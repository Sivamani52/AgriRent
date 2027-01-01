import "../config/env.js";
import mysql from "mysql2/promise";
import pool from "../db.js";

/**
 * Safe Phase 4 Migration: Copies all rows from existing MySQL `agrirent` (read-only)
 * into existing empty PostgreSQL `neondb` tables, preserves all IDs, booleans, JSONB,
 * dates/timestamps, and synchronizes all PostgreSQL IDENTITY sequences.
 */
async function main() {
    const mysqlConn = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        dateStrings: true,
    });

    const pgClient = await pool.connect();

    try {
        // 1. Discover PostgreSQL public tables, columns, and FK dependencies
        const { rows: pgTablesRes } = await pgClient.query(`
            SELECT tablename
            FROM pg_tables
            WHERE schemaname = 'public'
            ORDER BY tablename
        `);
        const pgTableNames = pgTablesRes.map((r) => r.tablename);

        // Check PostgreSQL tables are currently empty (safety check)
        for (const t of pgTableNames) {
            const { rows } = await pgClient.query(`SELECT COUNT(*)::int AS cnt FROM "${t}"`);
            if (rows[0].cnt > 0) {
                throw new Error(`Aborting: PostgreSQL table "${t}" already has ${rows[0].cnt} rows. Clear/inspect before migrating.`);
            }
        }

        const { rows: colRows } = await pgClient.query(`
            SELECT table_name, column_name, data_type, is_identity
            FROM information_schema.columns
            WHERE table_schema = 'public'
            ORDER BY table_name, ordinal_position
        `);
        const colsByTable = {};
        for (const c of colRows) {
            if (!colsByTable[c.table_name]) colsByTable[c.table_name] = [];
            colsByTable[c.table_name].push(c);
        }

        // Topological sort by FK dependencies
        const { rows: fkRows } = await pgClient.query(`
            SELECT
                tc.table_name AS child_table,
                ccu.table_name AS parent_table
            FROM information_schema.table_constraints tc
            JOIN information_schema.constraint_column_usage ccu
              ON ccu.constraint_name = tc.constraint_name
             AND ccu.table_schema = tc.table_schema
            WHERE tc.constraint_type = 'FOREIGN KEY'
              AND tc.table_schema = 'public'
              AND tc.table_name <> ccu.table_name
        `);

        const deps = new Map(pgTableNames.map((t) => [t, new Set()]));
        for (const fk of fkRows) {
            if (deps.has(fk.child_table) && deps.has(fk.parent_table)) {
                deps.get(fk.child_table).add(fk.parent_table);
            }
        }

        const orderedTables = [];
        const remaining = new Set(pgTableNames);
        while (remaining.size > 0) {
            let progressed = false;
            for (const t of [...remaining].sort()) {
                const unmet = [...deps.get(t)].filter((p) => remaining.has(p));
                if (unmet.length === 0) {
                    orderedTables.push(t);
                    remaining.delete(t);
                    progressed = true;
                }
            }
            if (!progressed) {
                throw new Error(`Circular FK dependency among: ${[...remaining].join(", ")}`);
            }
        }

        console.log(`Topological order (${orderedTables.length} tables): ${orderedTables.join(" -> ")}`);

        await pgClient.query("BEGIN");

        const report = [];
        let totalMySql = 0;
        let totalPg = 0;

        for (const table of orderedTables) {
            const pgCols = colsByTable[table] || [];
            const colNames = pgCols.map((c) => c.column_name);
            const [myRows] = await mysqlConn.query(`SELECT * FROM \`${table}\``);
            const myCount = myRows.length;
            totalMySql += myCount;

            if (myCount > 0) {
                const colListSql = colNames.map((c) => `"${c}"`).join(", ");
                const placeholders = colNames.map((_, idx) => `$${idx + 1}`).join(", ");
                const insertSql = `INSERT INTO "${table}" (${colListSql}) VALUES (${placeholders})`;

                for (const row of myRows) {
                    const values = pgCols.map((colMeta) => {
                        const val = row[colMeta.column_name];
                        if (val === undefined || val === null) return null;

                        if (colMeta.data_type === "boolean") {
                            if (typeof val === "boolean") return val;
                            if (typeof val === "number") return val !== 0;
                            if (typeof val === "string") return val === "1" || val.toLowerCase() === "true";
                            if (Buffer.isBuffer(val)) return val[0] !== 0;
                            return Boolean(val);
                        }

                        if (colMeta.data_type === "jsonb" || colMeta.data_type === "json") {
                            if (typeof val === "string") return val;
                            return JSON.stringify(val);
                        }

                        return val;
                    });
                    await pgClient.query(insertSql, values);
                }
            }

            // Sync identity sequence if present
            const identityCols = pgCols.filter((c) => c.is_identity === "YES");
            for (const idCol of identityCols) {
                await pgClient.query(
                    `SELECT setval(
                        pg_get_serial_sequence($1, $2),
                        COALESCE((SELECT MAX("${idCol.column_name}") FROM "${table}"), 0) + 1,
                        false
                    )`,
                    [`public.${table}`, idCol.column_name]
                );
            }

            const { rows: cntRes } = await pgClient.query(`SELECT COUNT(*)::int AS cnt FROM "${table}"`);
            const pgCount = cntRes[0].cnt;
            totalPg += pgCount;

            if (pgCount !== myCount) {
                throw new Error(`Row count mismatch on ${table}: MySQL=${myCount}, PG=${pgCount}`);
            }

            report.push({ table, mysql: myCount, pg: pgCount });
        }

        await pgClient.query("COMMIT");

        console.log(`\nMigration succeeded: ${report.length} tables, MySQL=${totalMySql} rows, PostgreSQL=${totalPg} rows`);
        for (const r of report) {
            if (r.pg > 0) console.log(`  ${r.table}: ${r.pg}`);
        }
    } catch (err) {
        await pgClient.query("ROLLBACK").catch(() => {});
        console.error("Migration aborted (rolled back):", err.message || err);
        process.exitCode = 1;
    } finally {
        pgClient.release();
        await mysqlConn.end();
        await pool.end();
    }
}

main();

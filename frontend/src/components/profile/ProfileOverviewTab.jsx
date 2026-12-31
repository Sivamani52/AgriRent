import { useState, useEffect } from 'react'
import {
  User,
  Mail,
  Phone,
  Shield,
  MapPin,
  Calendar,
  CheckCircle2,
  Clock,
  Briefcase,
  FileText,
  Building2,
  ExternalLink,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import userActivityService from '../../services/userActivityService'

export default function ProfileOverviewTab({ user, locationData, onEditClick }) {
  const [activityData, setActivityData] = useState({
    bookingCount: 0,
    equipmentCount: 0,
    isLoading: true,
  })

  // Fetch role-specific statistics
  useEffect(() => {
    let isMounted = true

    const loadActivity = async () => {
      try {
        if (user?.role === 'FARMER' && user?.farmer_id) {
          const bookings = await userActivityService.getFarmerBookings(user.farmer_id)
          if (isMounted) {
            setActivityData({
              bookingCount: bookings?.count || bookings?.data?.length || 0,
              equipmentCount: 0,
              isLoading: false,
            })
          }
        } else if (user?.role === 'OWNER' && user?.owner_id) {
          const [bookings, equipment] = await Promise.all([
            userActivityService.getOwnerBookings(user.owner_id),
            userActivityService.getOwnerEquipment(user.owner_id),
          ])
          if (isMounted) {
            setActivityData({
              bookingCount: bookings?.count || bookings?.data?.length || 0,
              equipmentCount: equipment?.count || equipment?.data?.length || 0,
              isLoading: false,
            })
          }
        } else {
          if (isMounted) {
            setActivityData({ bookingCount: 0, equipmentCount: 0, isLoading: false })
          }
        }
      } catch {
        if (isMounted) {
          setActivityData({ bookingCount: 0, equipmentCount: 0, isLoading: false })
        }
      }
    }

    loadActivity()
    return () => {
      isMounted = false
    }
  }, [user])

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A'
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  }

  return (
    <div className="space-y-6">
      {/* 2-Column Grid for Primary Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Personal & Contact Information */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Personal Information</h2>
            </div>
            <button
              type="button"
              onClick={onEditClick}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 underline"
            >
              Edit Details
            </button>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-medium text-slate-500 uppercase tracking-wider">Full Name</dt>
              <dd className="font-semibold text-slate-900 mt-0.5">{user?.full_name}</dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500 uppercase tracking-wider">Account ID</dt>
              <dd className="font-mono text-xs font-semibold text-slate-700 mt-1">
                UID-{String(user?.id).padStart(5, '0')}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500 uppercase tracking-wider">Email Address</dt>
              <dd className="flex items-center space-x-1.5 font-medium text-slate-800 mt-0.5 break-all">
                <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <span>{user?.email}</span>
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500 uppercase tracking-wider">Mobile Number</dt>
              <dd className="flex items-center space-x-1.5 font-medium text-slate-800 mt-0.5">
                <Phone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <span>+91 {user?.phone}</span>
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500 uppercase tracking-wider">Account Status</dt>
              <dd className="mt-1">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                  {user?.status || 'ACTIVE'}
                </span>
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500 uppercase tracking-wider">Registration Date</dt>
              <dd className="flex items-center space-x-1 text-xs text-slate-700 mt-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{formatDate(user?.created_at)}</span>
              </dd>
            </div>
          </dl>
        </div>

        {/* Card 2: Location & Address Information */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-green-50 text-green-700 flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">Registered Location</h2>
            </div>
            {(user?.role === 'FARMER' || user?.role === 'OWNER') && (
              <button
                type="button"
                onClick={onEditClick}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 underline"
              >
                Change Area
              </button>
            )}
          </div>

          {locationData || user?.geo_district || user?.geo_village ? (
            <div className="space-y-3 text-sm">
              <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl">
                <div className="text-xs font-medium text-emerald-800 uppercase tracking-wide">
                  Administrative / Registered Area
                </div>
                <div className="text-base font-bold text-emerald-950 mt-0.5">
                  {[user?.geo_village || locationData?.village, (user?.geo_mandal || locationData?.mandal) ? `${user?.geo_mandal || locationData?.mandal} Mandal` : ''].filter(Boolean).join(', ')}
                </div>
                <div className="text-xs text-emerald-700 mt-0.5">
                  {[
                    (user?.geo_district || locationData?.district) ? `${user?.geo_district || locationData?.district} District` : '',
                    user?.geo_state || locationData?.state,
                    (user?.geo_pin_code || locationData?.pin_code) ? `PIN: ${user?.geo_pin_code || locationData?.pin_code}` : '',
                  ].filter(Boolean).join(', ')}
                  {locationData?.panchayat && ` • ${locationData.panchayat} Panchayat`}
                </div>
                {user?.geo_latitude && user?.geo_longitude && (
                  <div className="text-[11px] font-medium text-emerald-800 mt-1">
                    Coordinates ({user?.geo_location_source || 'MANUAL'}): {user.geo_latitude}, {user.geo_longitude}
                  </div>
                )}
              </div>

              {user?.address && (
                <div className="pt-1">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider block">
                    Farm / Street Address:
                  </span>
                  <p className="text-sm font-medium text-slate-800 mt-0.5 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    {user.address}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 bg-slate-50 rounded-xl text-center border border-dashed border-slate-300">
              <MapPin className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No Location Assigned</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Setting your village and mandal helps connect you with nearby farm equipment and local farmers.
              </p>
              {(user?.role === 'FARMER' || user?.role === 'OWNER') && (
                <button
                  type="button"
                  onClick={onEditClick}
                  className="mt-3 px-3 py-1.5 bg-emerald-700 text-white rounded-lg text-xs font-semibold hover:bg-emerald-800"
                >
                  Set Location Now
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Role-Specific Context Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-2 pb-4 mb-4 border-b border-slate-100">
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Briefcase className="w-4 h-4" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            {user?.role === 'FARMER' && 'Farmer Profile & Booking Summary'}
            {user?.role === 'OWNER' && 'Equipment Owner Operations'}
            {user?.role === 'AREA_ADMIN' && 'Area Administrator Jurisdiction'}
            {user?.role === 'SUPER_ADMIN' && 'Super Administrator Platform Scope'}
          </h2>
        </div>

        {/* 1. FARMER VIEW */}
        {user?.role === 'FARMER' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Farmer Identifier Code</div>
              <div className="text-base font-bold text-slate-900 mt-1">
                {user?.farmer_code || `FARMER-${String(user?.farmer_id || user?.id).padStart(4, '0')}`}
              </div>
              <div className="text-xs text-slate-500 mt-1">Government/Portal registration ID</div>
            </div>

            <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-100">
              <div className="text-xs text-emerald-800 font-medium">Rental Bookings</div>
              <div className="text-2xl font-black text-emerald-900 mt-1">
                {activityData.bookingCount}
              </div>
              <div className="text-xs text-emerald-700 mt-1">Total equipment rentals placed</div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Quick Equipment Access</div>
                <div className="text-xs text-slate-600 mt-1">
                  Find tractors, harvesters & tillers available in your mandal.
                </div>
              </div>
              <Link
                to="/#equipment"
                className="inline-flex items-center text-xs font-semibold text-emerald-700 hover:text-emerald-800 mt-2"
              >
                <span>Browse Machinery</span>
                <ExternalLink className="w-3 h-3 ml-1" />
              </Link>
            </div>
          </div>
        )}

        {/* 2. OWNER VIEW */}
        {user?.role === 'OWNER' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-500 font-medium">Owner Verification</div>
                <div className="mt-1">
                  {user?.verification_status === 'VERIFIED' ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3 h-3 mr-1" /> Verified Owner
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800">
                      <Clock className="w-3 h-3 mr-1" /> Verification Pending
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-1">Verified by Area Admin team</div>
              </div>

              <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-100">
                <div className="text-xs text-blue-800 font-medium">Listed Machinery</div>
                <div className="text-2xl font-black text-blue-900 mt-1">
                  {activityData.equipmentCount}
                </div>
                <div className="text-xs text-blue-700 mt-1">Tractors & implements registered</div>
              </div>

              <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-100">
                <div className="text-xs text-emerald-800 font-medium">Booking Requests</div>
                <div className="text-2xl font-black text-emerald-900 mt-1">
                  {activityData.bookingCount}
                </div>
                <div className="text-xs text-emerald-700 mt-1">Rental requests received</div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 text-xs">
                <div className="font-bold text-slate-800">
                  Advance Payment Reception (UPI / Bank Transfer)
                </div>
                <div className="text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    UPI ID: <strong className="font-mono text-slate-900">{user?.upi_id || 'Not configured'}</strong>
                  </span>
                  <span>
                    Bank A/C:{' '}
                    <strong className="font-mono text-slate-900">
                      {user?.bank_account_number
                        ? `${'X'.repeat(Math.max(4, String(user.bank_account_number).length - 4))}${String(user.bank_account_number).slice(-4)}`
                        : 'Not configured'}
                    </strong>
                  </span>
                  {user?.ifsc_code && (
                    <span>
                      IFSC: <strong className="font-mono text-slate-900">{user.ifsc_code}</strong>
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onEditClick}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 underline shrink-0 text-left"
              >
                Update Payout Details
              </button>
            </div>
          </div>
        )}

        {/* 3. AREA ADMIN VIEW */}
        {user?.role === 'AREA_ADMIN' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-purple-50/60 rounded-xl border border-purple-100">
              <div className="flex items-center space-x-2 text-purple-900 font-semibold text-sm">
                <Building2 className="w-4 h-4 text-purple-700" />
                <span>Assigned Jurisdiction</span>
              </div>
              <div className="text-base font-bold text-purple-950 mt-1">
                {locationData ? `${locationData.mandal} Mandal (${locationData.district} District)` : 'Designated Mandal'}
              </div>
              <p className="text-xs text-purple-700 mt-1">
                Responsible for owner onboarding, initial & final machinery physical inspections, and local dispute arbitration.
              </p>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="flex items-center space-x-2 text-slate-900 font-semibold text-sm">
                <Shield className="w-4 h-4 text-emerald-600" />
                <span>Administrative Privileges</span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Area assignment is strictly controlled and audited by Super Administration. To change your administrative territory, contact the head portal office.
              </p>
            </div>
          </div>
        )}

        {/* 4. SUPER ADMIN VIEW */}
        {user?.role === 'SUPER_ADMIN' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-200">
              <div className="flex items-center space-x-2 text-amber-950 font-bold text-sm">
                <Shield className="w-4 h-4 text-amber-700" />
                <span>Global Platform Control</span>
              </div>
              <p className="text-xs text-amber-900 mt-1">
                Unrestricted administrative authority across all districts, mandals, financial transactions, and platform user roles.
              </p>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="flex items-center space-x-2 text-slate-900 font-semibold text-sm">
                <FileText className="w-4 h-4 text-slate-600" />
                <span>Territory & User Management</span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Super Admins can create new mandal locations, assign Area Admins, and resolve system-wide escalated disputes.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}


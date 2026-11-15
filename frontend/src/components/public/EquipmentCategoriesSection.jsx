import { useState } from 'react'
import {
  Tractor,
  Layers,
  RotateCw,
  Wrench,
  Calendar,
  Droplets,
  Compass,
  Truck,
  ArrowRight,
  Sparkles,
  Info,
} from 'lucide-react'
import Button from '../common/Button'
import Card from '../common/Card'
import CategoryDetailsModal from './CategoryDetailsModal'

function EquipmentCategoriesSection() {
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const categories = [
    {
      id: 'tractors',
      name: 'Tractors',
      description:
        '35HP to 75HP utility, row-crop, and 4WD tractors for heavy plowing, harrowing, trailer haulage, and PTO-driven field work.',
      icon: Tractor,
      details: [
        'Available in 35HP, 45HP, 55HP, and 75HP 4WD configurations.',
        'Supports standard 3-point hitch and dual-speed PTO implements.',
        'Ideal for land preparation, deep plowing, and farm transport.',
      ],
    },
    {
      id: 'harvesters',
      name: 'Harvesters',
      description:
        'Multi-crop combine harvesters and grain threshers designed for rapid cutting, threshing, and cleaning of seasonal crops.',
      icon: Layers,
      details: [
        'Suitable for paddy, wheat, maize, and pulse crops.',
        'Minimizes post-harvest field loss and labor constraints.',
        'Available with track or wheel attachments for varying soil conditions.',
      ],
    },
    {
      id: 'rotavators',
      name: 'Rotavators',
      description:
        'Rotary tillers that pulverize soil, incorporate crop residue, and prepare a fine seedbed in a single efficient pass.',
      icon: RotateCw,
      details: [
        'Heavy-duty boron steel blades for durable performance.',
        'Reduces soil preparation passes and conserves soil moisture.',
        'Available in 5-foot, 6-foot, and 7-foot working widths.',
      ],
    },
    {
      id: 'cultivators',
      name: 'Cultivators',
      description:
        'Spring-loaded and rigid-tine cultivators used for secondary tillage, aerating soil beds, and eradicating stubborn weeds.',
      icon: Wrench,
      details: [
        'Standard 9-tine and 11-tine configurations.',
        'Heavy-duty springs withstand hidden roots and stony fields.',
        'Promotes root development and aerates compacted soil.',
      ],
    },
    {
      id: 'seed-drills',
      name: 'Seed Drills',
      description:
        'Zero-till and conventional seed-cum-fertilizer drills for precision seed metering and consistent soil depth placement.',
      icon: Calendar,
      details: [
        'Uniform row-to-row spacing and depth control.',
        'Simultaneous seed and granular fertilizer application.',
        'Optimized for zero-tillage wheat, pulses, and grain sowing.',
      ],
    },
    {
      id: 'sprayers',
      name: 'Sprayers',
      description:
        'Tractor-mounted boom sprayers and orchard mist sprayers providing uniform coverage for pest and nutrient protection.',
      icon: Droplets,
      details: [
        'High-capacity 400L to 600L poly tanks with anti-drip nozzles.',
        'Adjustable boom arms for field crops and high-reach misting for orchards.',
        'Delivers calibrated chemical application and minimizes waste.',
      ],
    },
    {
      id: 'tillers',
      name: 'Tillers',
      description:
        'Compact walk-behind power tillers and inter-cultivators engineered for wet paddy puddling, vegetable plots, and orchards.',
      icon: Compass,
      details: [
        '10HP to 15HP diesel engines with high fuel efficiency.',
        'Easily maneuvers in small terraced fields and narrow crop rows.',
        'Comes with interchangeable rotary blades and ridger attachments.',
      ],
    },
    {
      id: 'other',
      name: 'Other Agricultural Equipment',
      description:
        'Specialized agricultural implements including laser land levellers, hydraulic tipping trailers, and straw balers.',
      icon: Truck,
      details: [
        'Hydraulic trailers for crop transport and manure spreading.',
        'Laser land levellers for uniform irrigation water distribution.',
        'Straw balers for clean residue collection and fodder management.',
      ],
    },
  ]

  const handleExplore = (cat) => {
    setSelectedCategory(cat)
    setIsModalOpen(true)
  }

  return (
    <section id="equipment" className="py-12 sm:py-16 lg:py-20 bg-white border-b border-[#e2e8f0] w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12 space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#f0fdf4] text-[#166534] text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-[#22c55e]" />
            <span>Farm Machinery Catalog</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1e293b] tracking-tight">
            Equipment Categories
          </h2>

          <p className="text-xs sm:text-sm lg:text-base text-[#64748b] leading-relaxed">
            Explore agricultural machinery categories available for local rental. From primary tillage to seasonal harvest.
          </p>

          {/* Presentation Note */}
          <div className="inline-flex items-center gap-1.5 text-xs text-[#64748b] bg-[#f8fafc] px-3.5 py-1.5 rounded-full border border-[#e2e8f0]">
            <Info className="w-3.5 h-3.5 text-[#166534] shrink-0" />
            <span>Static presentation catalog &bull; Live inventory connected in subsequent levels</span>
          </div>
        </div>

        {/* 8 Categories Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((cat) => {
            const Icon = cat.icon
            return (
              <Card
                key={cat.id}
                hoverable
                className="group flex flex-col justify-between p-5 sm:p-6 border border-[#e2e8f0] transition-all bg-[#f8fafc] hover:bg-white"
              >
                <div className="space-y-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#f0fdf4] text-[#166534] flex items-center justify-center group-hover:bg-[#166534] group-hover:text-white transition-colors duration-200 shrink-0">
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </div>

                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[#1e293b] group-hover:text-[#166534] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-[#64748b] leading-relaxed line-clamp-3">
                      {cat.description}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-[#e2e8f0]">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExplore(cat)}
                    className="w-full text-xs font-semibold group-hover:bg-[#166534] group-hover:text-white group-hover:border-[#166534] transition-all"
                    icon={ArrowRight}
                    iconPosition="right"
                  >
                    Explore Category
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      </div>

      {/* Category Details Modal */}
      <CategoryDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        category={selectedCategory}
      />
    </section>
  )
}

export default EquipmentCategoriesSection

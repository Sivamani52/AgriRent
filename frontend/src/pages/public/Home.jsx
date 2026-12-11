import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import HeroSection from '../../components/public/HeroSection'
import AboutSection from '../../components/public/AboutSection'
import HowItWorksSection from '../../components/public/HowItWorksSection'
import EquipmentCategoriesSection from '../../components/public/EquipmentCategoriesSection'
import WhyChooseSection from '../../components/public/WhyChooseSection'
import FarmerOwnerSections from '../../components/public/FarmerOwnerSections'
import TrustSupportSection from '../../components/public/TrustSupportSection'
import FaqSection from '../../components/public/FaqSection'
import ContactSection from '../../components/public/ContactSection'

function Home() {
  const { hash } = useLocation()

  useEffect(() => {
    if (!hash) return
    const targetId = hash.replace(/^#/, '')
    const el = document.getElementById(targetId)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }, [hash])

  return (
    <div className="w-full overflow-hidden space-y-0">
      {/* 1. Hero Section */}
      <HeroSection />

      {/* 2. About Us Section */}
      <AboutSection />

      {/* 3. How AgriRent Works Section */}
      <HowItWorksSection />

      {/* 4. Equipment Categories Section */}
      <EquipmentCategoriesSection />

      {/* 5. Why Choose AgriRent? Section */}
      <WhyChooseSection />

      {/* 6. Farmer and Owner Sections */}
      <FarmerOwnerSections />

      {/* 7. Trust & Support (Role of Area Administrators) Section */}
      <TrustSupportSection />

      {/* 8. FAQ Section */}
      <FaqSection />

      {/* 9. Contact Section */}
      <ContactSection />
    </div>
  )
}

export default Home

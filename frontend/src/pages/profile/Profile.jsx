import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import locationService from '../../services/locationService'
import ProfileHeader from '../../components/profile/ProfileHeader'
import ProfileOverviewTab from '../../components/profile/ProfileOverviewTab'
import EditProfileTab from '../../components/profile/EditProfileTab'
import LocationManagementTab from '../../components/profile/LocationManagementTab'
import AccountSettingsTab from '../../components/profile/AccountSettingsTab'

export default function Profile() {
  const { user, refreshUser, getRoleDashboardPath } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const activeTab = searchParams.get('tab') || 'overview'
  const [locationData, setLocationData] = useState(null)

  const handleSelectTab = (tabId) => {
    setSearchParams(tabId === 'overview' ? {} : { tab: tabId })
  }

  // Load location details for user's assigned location_id
  useEffect(() => {
    let isMounted = true

    if (!user?.location_id) {
      return
    }

    locationService
      .getLocationById(user.location_id)
      .then((res) => {
        if (isMounted && res && res.success && res.data) {
          setLocationData(res.data)
        }
      })
      .catch(() => {
        if (isMounted) setLocationData(null)
      })

    return () => {
      isMounted = false
    }
  }, [user?.location_id])

  const handleProfileUpdated = async () => {
    if (refreshUser) {
      const freshUser = await refreshUser()
      if (freshUser?.location_id) {
        try {
          const res = await locationService.getLocationById(freshUser.location_id)
          if (res?.success && res.data) {
            setLocationData(res.data)
          }
        } catch {
          // ignore
        }
      }
    }
    handleSelectTab('overview')
  }

  const handleLocationUpdated = async () => {
    if (refreshUser) {
      const freshUser = await refreshUser()
      if (freshUser?.location_id) {
        try {
          const res = await locationService.getLocationById(freshUser.location_id)
          if (res?.success && res.data) {
            setLocationData(res.data)
          }
        } catch {
          // ignore
        }
      }
    }
  }

  const dashboardPath = getRoleDashboardPath(user?.role)

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        {/* Navigation Breadcrumb & Back Link */}
        <div className="flex items-center justify-between mb-6">
          <Link
            to={dashboardPath}
            className="inline-flex items-center text-sm font-medium text-slate-600 hover:text-emerald-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" />
            <span>Back to Dashboard</span>
          </Link>
          <div className="text-xs text-slate-500">
            Role: <span className="font-semibold text-slate-800">{user?.role}</span>
          </div>
        </div>

        {/* Profile Header & Tabs */}
        <ProfileHeader
          user={user}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          locationData={locationData}
        />

        {/* Tab Content Display */}
        <div>
          {activeTab === 'overview' && (
            <ProfileOverviewTab
              user={user}
              locationData={locationData}
              onEditClick={() => handleSelectTab('edit')}
            />
          )}

          {activeTab === 'edit' && (
            <EditProfileTab
              user={user}
              onCancel={() => handleSelectTab('overview')}
              onSaveSuccess={handleProfileUpdated}
            />
          )}

          {activeTab === 'location' && (
            <LocationManagementTab
              user={user}
              locationData={locationData}
              onLocationUpdated={handleLocationUpdated}
            />
          )}

          {activeTab === 'settings' && <AccountSettingsTab user={user} />}
        </div>
      </div>
    </div>
  )
}

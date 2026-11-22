import AdminDashboard from '../dashboards/AdminDashboard'
import ManagerDashboard from '../dashboards/ManagerDashboard'
import MemberDashboard from '../dashboards/MemberDashboard'
import TeamLeadDashboard from '../dashboards/TeamLeadDashboard'
import { useAuth } from '../context/AuthContext'

export default function Dashboard() {
  const { user } = useAuth()

  if (user?.role === 'admin') return <AdminDashboard />
  if (user?.role === 'manager') return <ManagerDashboard />
  if (user?.role === 'project_lead') return <TeamLeadDashboard />
  return <MemberDashboard />
}

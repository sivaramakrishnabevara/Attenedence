export type UserRole = 'admin' | 'employee';

export interface AuthUser {
  id: number;
  role: UserRole;
  subRole?: string;
  empId?: string;
  name: string;
  email: string;
  phone?: string | null;
  designation?: string | null;
  department?: string | null;
  joiningDate?: string | null;
  profileImage?: string | null;
  assignedOffice?: string | null;
  officeRadiusMeters?: number | null;
}

export interface EmployeeItem {
  id: number;
  empId: string;
  name: string;
  email: string;
  phone: string | null;
  departmentId: number | null;
  departmentName: string;
  designation: string | null;
  joiningDate: string;
  profileImage: string | null;
  employmentStatus: 'active' | 'inactive';
  officeId: number | null;
  officeName: string;
  faceStatus: 'registered' | 'not_registered' | 'unavailable';
  registeredAngles: number;
  createdAt: string;
}

export interface DepartmentItem {
  id: number;
  departmentName: string;
  description: string | null;
  status: 'active' | 'inactive';
  totalEmployees: number;
  activeEmployees: number;
  presentToday: number;
  attendancePercentage: number;
}

export interface OfficeLocation {
  id: number;
  office_name: string;
  address: string;
  latitude: number;
  longitude: number;
  allowed_radius_meters: number;
  status: 'active' | 'inactive';
  assigned_employees?: number;
}

export interface AttendanceRecord {
  id: number;
  emp_id: string;
  employee_name?: string;
  profile_image?: string | null;
  department_name?: string | null;
  office_name?: string | null;
  attendance_date: string;
  check_in_time: string | null;
  check_out_time: string | null;
  total_working_minutes: number;
  attendance_status: 'present' | 'late' | 'half_day' | 'absent' | 'on_leave' | 'holiday';
  check_in_face_score: number | null;
  check_out_face_score: number | null;
  check_in_face_distance: number | null;
  check_out_face_distance: number | null;
  check_in_location_distance: number | null;
  check_out_location_distance: number | null;
  attendance_source: 'biometric' | 'manual_correction' | 'leave_sync';
  remarks: string | null;
}

export interface LeaveRequest {
  id: number;
  emp_id: string;
  employee_name?: string;
  department_name?: string;
  leave_type: 'casual' | 'sick' | 'personal' | 'other';
  from_date: string;
  to_date: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  admin_remarks: string | null;
  reviewed_by_name?: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface HolidayItem {
  id: number;
  holiday_name: string;
  holiday_date: string;
  description: string | null;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

export interface AppSettings {
  organizationName: string;
  organizationLogo?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  privacyPolicyText?: string | null;
  officeStartTime: string;
  officeEndTime: string;
  lateEntryGraceMinutes: number;
  minimumWorkingMinutes: number;
  timezone: string;
  dateFormat: string;
  timeFormat: '12h' | '24h';
  gpsVerificationEnabled: boolean;
  defaultOfficeRadiusMeters: number;
  maxGpsAccuracyMeters: number;
  workingDays: string[];
}

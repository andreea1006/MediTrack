
export type UserRole = 'patient' | 'doctor' | 'front-desk';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  dateOfBirth?: string; // YYYY-MM-DD
  phone?: string;
}

export interface Doctor {
  id: string;
  userId: string;
  name: string;
  specialization: string;
  bio: string;
}

export interface Service {
  id: string;
  doctorId: string;
  name:string;
  description: string;
  price: number;
  duration: number; // in minutes
}

export interface AppointmentDetails {
    diagnosis: string;
    medication: { name: string; dosage: string; frequency: string }[];
    notes: string;
    deviceReadings?: { device: string; reading: string; }[];
}

export interface Appointment {
  id: string;
  patientId: string; // This will be the auth UID, can be "" initially if booked by front-desk for a new patient
  patientName: string;
  patientEmail?: string; // Store email to link accounts later
  doctorId: string;
  doctorName: string;
  serviceIds: string[];
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  status: 'scheduled' | 'completed' | 'cancelled';
  details?: AppointmentDetails;
}

export interface DoctorSchedule {
  doctorId: string;
  availability: {
    [day: string]: { start: string, end: string }[] | null; // day: 'monday', 'tuesday', etc.
  };
}

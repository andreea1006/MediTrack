
import { db } from '@/lib/firebase';
import type { DoctorSchedule } from '@/lib/types';
import { collection, doc, getDoc, setDoc, getDocs } from 'firebase/firestore';

const schedulesCollection = collection(db, 'doctorSchedules');

export const getAllSchedules = async (): Promise<DoctorSchedule[]> => {
    const snapshot = await getDocs(schedulesCollection);
    return snapshot.docs.map(doc => ({ doctorId: doc.id, ...doc.data() } as DoctorSchedule));
}

export const getScheduleForDoctor = async (doctorId: string): Promise<DoctorSchedule['availability']> => {
    const scheduleDocRef = doc(db, "doctorSchedules", doctorId);
    const scheduleDoc = await getDoc(scheduleDocRef);
    if (scheduleDoc.exists()) {
        return scheduleDoc.data().availability;
    } else {
        // Return a default schedule if none exists
        return {
            monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: null, sunday: null
        };
    }
};

export const saveScheduleForDoctor = async (doctorId: string, availability: DoctorSchedule['availability']): Promise<void> => {
    const scheduleDocRef = doc(db, "doctorSchedules", doctorId);
    await setDoc(scheduleDocRef, { doctorId, availability });
};

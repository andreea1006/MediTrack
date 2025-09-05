
import { db, auth } from '@/lib/firebase';
import type { Doctor, User } from '@/lib/types';
import { collection, getDocs, doc, getDoc, updateDoc, deleteDoc, writeBatch, query, where, addDoc, setDoc } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { userExistsByEmail } from './userService';

const doctorsCollection = collection(db, 'doctors');
const usersCollection = collection(db, 'users');

export const getAllDoctors = async (): Promise<Doctor[]> => {
    const snapshot = await getDocs(doctorsCollection);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
};

export const getDoctorById = async (id: string): Promise<Doctor | null> => {
    const docRef = doc(db, 'doctors', id);
    const docSnap = await getDoc(docRef);
    return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } as Doctor : null;
};

export const getDoctorByUserId = async (userId: string): Promise<Doctor | null> => {
    const q = query(doctorsCollection, where("userId", "==", userId));
    const snapshot = await getDocs(q);
    if (snapshot.empty) {
        return null;
    }
    const doc = snapshot.docs[0];
    return { id: doc.id, ...doc.data() } as Doctor;
};

export const getDoctorsWithUsers = async (): Promise<{ doctors: Doctor[], users: User[] }> => {
    const doctorsSnapshot = await getDocs(doctorsCollection);
    const doctorsData = doctorsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));

    if (doctorsData.length === 0) {
        return { doctors: [], users: [] };
    }

    const userIds = doctorsData.map(d => d.userId).filter(Boolean);
    if (userIds.length === 0) return { doctors: doctorsData, users: [] };
    
    const usersQuery = query(usersCollection, where("__name__", "in", userIds));
    const usersSnapshot = await getDocs(usersQuery);
    
    const usersData = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
    return { doctors: doctorsData, users: usersData };
};

export const getPatientsForDoctor = async (authUserId: string): Promise<User[]> => {
    const doctor = await getDoctorByUserId(authUserId);
    if (!doctor) return [];

    const appointmentsQuery = query(collection(db, "appointments"), where("doctorId", "==", doctor.id));
    const appointmentsSnap = await getDocs(appointmentsQuery);
    const patientIds = [...new Set(appointmentsSnap.docs.map(doc => doc.data().patientId))];

    if (patientIds.length === 0) {
         return [];
    }
    
    const patientsQuery = query(collection(db, "users"), where("role", "==", "patient"));
    const allPatientsSnap = await getDocs(patientsQuery);
    const allPatients = allPatientsSnap.docs.map(d => ({id: d.id, ...d.data() } as User));
    
    return allPatients.filter(p => patientIds.includes(p.id));
};

export const createDoctorWithAuth = async (data: {
    email: string;
    name: string;
    specialization: string;
    password?: string;
}, adminUser: User) => {
     if (!adminUser || adminUser.role !== 'front-desk') {
      throw new Error("Operațiune permisă doar pentru administratori autentificați.");
    }

    const lowerCaseEmail = data.email.toLowerCase();
    const existingUser = await userExistsByEmail(lowerCaseEmail);
    if (existingUser) {
        throw new Error("Un utilizator cu acest email există deja în sistem.");
    }
    
    if (!data.password) {
        throw new Error("Este necesară o parolă temporară.");
    }
    
    // This is a client-side workaround for a server-side operation.
    // We can't use Firebase Admin SDK on the client.
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, lowerCaseEmail, data.password);
        const newUserAuth = userCredential.user;

        const batch = writeBatch(db);

        // Create user document
        const userDocRef = doc(db, 'users', newUserAuth.uid);
        const newUserData: Omit<User, 'id'> = {
            name: data.name,
            email: lowerCaseEmail,
            role: 'doctor',
        };
        batch.set(userDocRef, newUserData);

        // Create doctor document
        const doctorDocRef = doc(collection(db, 'doctors'));
        const newDoctorData: Omit<Doctor, 'id'> = {
            userId: newUserAuth.uid,
            name: data.name,
            specialization: data.specialization,
            bio: "", 
        };
        batch.set(doctorDocRef, newDoctorData);
        
        await batch.commit();
        
        // The important part: sign out the newly created user and re-authenticate the admin
        // This is necessary because createUserWithEmailAndPassword signs in the new user.
        await auth.signOut();

        return { userId: newUserAuth.uid, doctorId: doctorDocRef.id };

    } catch (error: any) {
        console.error("Error creating doctor with auth:", error);
        throw new Error(`Failed to create doctor account: ${error.message}`);
    }
}


export const updateDoctorWithUser = async (doctorId: string, userId: string, doctorData: Partial<Doctor>, userData: Partial<User>) => {
    const batch = writeBatch(db);
    
    const doctorDocRef = doc(db, "doctors", doctorId);
    batch.update(doctorDocRef, doctorData);

    if (userId) {
        const userDocRef = doc(db, "users", userId);
        batch.update(userDocRef, userData);
    }
    
    await batch.commit();
};

export const deleteDoctorWithUser = async (doctorId: string, userId: string) => {
    // This is a placeholder. On client-side you cannot delete an auth user.
    // This would need to be a cloud function with admin privileges.
    // For now, we only delete firestore documents.
    const batch = writeBatch(db);

    const doctorDocRef = doc(db, "doctors", doctorId);
    batch.delete(doctorDocRef);

    if(userId) {
        const userDocRef = doc(db, "users", userId);
        batch.delete(userDocRef);
    }
    
    await batch.commit();
    console.warn(`User documents for ${userId} deleted. The Auth account must be deleted manually from the Firebase Console.`);
};

export const linkAuthToUser = async (newUid: string, temporaryUser: User) => {
    const batch = writeBatch(db);

    // 1. Create the new user document with the real UID
    const newUserDocRef = doc(db, 'users', newUid);
    const newUserData: Omit<User, 'id'> = {
        name: temporaryUser.name,
        email: temporaryUser.email,
        role: 'doctor',
    };
    batch.set(newUserDocRef, newUserData);

    // 2. Find the doctor document that has the temporary email as userId
    const q = query(collection(db, 'doctors'), where('userId', '==', temporaryUser.id));
    const doctorQuerySnapshot = await getDocs(q);

    if (!doctorQuerySnapshot.empty) {
        const doctorDoc = doctorQuerySnapshot.docs[0];
        // 3. Update the doctor document with the new UID
        batch.update(doctorDoc.ref, { userId: newUid });
    } else {
        // This case would be an error, a doctor record should exist.
        throw new Error("Doctor profile not found for invited user.");
    }
    
    // 4. Delete the temporary user document
    const tempUserDocRef = doc(db, 'users', temporaryUser.id);
    batch.delete(tempUserDocRef);

    await batch.commit();
}

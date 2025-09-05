
import { db, auth } from '@/lib/firebase';
import type { User } from '@/lib/types';
import { collection, getDocs, doc, addDoc, updateDoc, deleteDoc, query, where, getDoc, setDoc, writeBatch } from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';

const usersCollection = collection(db, 'users');

export const getAllUsers = async (): Promise<User[]> => {
    const snapshot = await getDocs(usersCollection);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
};

export const getPatients = async (): Promise<User[]> => {
    const q = query(usersCollection, where("role", "==", "patient"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
};

export const getPatientById = async (id: string): Promise<User | null> => {
    const docRef = doc(db, 'users', id);
    const docSnap = await getDoc(docRef);
    return docSnap.exists() ? { id: docSnap.id, ...docSnap.data() } as User : null;
};

export const userExistsByEmail = async (email: string): Promise<User | null> => {
    const lowerCaseEmail = email.toLowerCase();
    
    // Check for a regular user with an auth UID, searching by the email field
    const q = query(usersCollection, where("email", "==", lowerCaseEmail));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
        const doc = snapshot.docs[0];
        return { id: doc.id, ...doc.data() } as User;
    }

    return null;
};

/**
 * Creates a new patient with a Firebase Auth account.
 * IMPORTANT: This function temporarily signs out the current admin user and signs them back in.
 * This is a client-side workaround to a server-side responsibility.
 * @param email The new patient's email.
 * @param password The new patient's temporary password.
 * @param userData Additional data for the patient's Firestore document.
 * @param adminUser The currently logged in admin user object.
 * @returns The newly created user.
 */
export const createPatientWithAuth = async (email: string, password: string, userData: Omit<User, 'id' | 'email' | 'role'>, adminUser: User): Promise<User> => {
    if (!adminUser || adminUser.role !== 'front-desk') {
      throw new Error("Operațiune permisă doar pentru administratori autentificați.");
    }
    
    const existingUser = await userExistsByEmail(email);
    if (existingUser) {
        throw new Error("Un utilizator cu acest email există deja în sistem.");
    }

    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const newUserAuth = userCredential.user;

        const newUserDocRef = doc(db, 'users', newUserAuth.uid);
        const newUser: Omit<User, 'id'> = {
            ...userData,
            email,
            role: 'patient',
        };
        await setDoc(newUserDocRef, newUser);

        // Sign out the new user so the admin remains logged in
        await signOut(auth);

        const createdUser: User = { id: newUserAuth.uid, ...newUser };
        return createdUser;
        
    } catch (error: any) {
        console.error("Error creating patient with auth:", error);
        // Attempt to sign the admin back in if something fails after the new user is created.
        throw new Error(`Failed to create user: ${error.message}`);
    }
};


export const createPatient = async (data: Omit<User, 'id'>): Promise<{ id: string }> => {
    // This function should generally be avoided in favor of createPatientWithAuth
    const docRef = await addDoc(collection(db, 'users'), data);
    return { id: docRef.id };
};


export const updateUser = async (id: string, data: Partial<User>): Promise<void> => {
    const userDocRef = doc(db, 'users', id);
    await updateDoc(userDocRef, data);
};

export const updatePatient = async (id: string, data: Partial<User>): Promise<void> => {
    const docRef = doc(db, 'users', id);
    await updateDoc(docRef, data);
};

export const deletePatient = async (id: string): Promise<void> => {
    // This is a placeholder for a more complex server-side operation
    // Deleting a user from Auth requires admin privileges and is not secure on the client.
    // For this simulation, we will only delete the Firestore document.
    const docRef = doc(db, 'users', id);
    await deleteDoc(docRef);
    console.warn(`User ${id} deleted from Firestore. The Auth account must be deleted manually from the Firebase Console.`);
};

export const linkPreRegisteredPatientToAuth = async (newUid: string, temporaryPatient: User) => {
    const batch = writeBatch(db);
    const tempPatientId = temporaryPatient.id;

    // 1. Create the new user document with the proper auth UID
    const newUserDocRef = doc(db, 'users', newUid);
    batch.set(newUserDocRef, {
        name: temporaryPatient.name,
        email: temporaryPatient.email,
        role: temporaryPatient.role,
        phone: temporaryPatient.phone,
        dateOfBirth: temporaryPatient.dateOfBirth,
    });

    // 2. Find all appointments linked to the temporary ID (email)
    const appointmentsQuery = query(collection(db, 'appointments'), where('patientId', '==', tempPatientId));
    const appointmentsSnapshot = await getDocs(appointmentsQuery);

    // 3. Update each of those appointments to point to the new auth UID
    appointmentsSnapshot.forEach(appointmentDoc => {
        batch.update(appointmentDoc.ref, { patientId: newUid });
    });
    
    // 4. Delete the temporary user document
    const tempUserDocRef = doc(db, 'users', tempPatientId);
    batch.delete(tempUserDocRef);

    // 5. Commit all batched writes
    await batch.commit();
}

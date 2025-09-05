
import { db } from '@/lib/firebase';
import type { Service } from '@/lib/types';
import { collection, getDocs, doc, addDoc, updateDoc, deleteDoc, query, where, getDoc } from 'firebase/firestore';

const servicesCollection = collection(db, 'services');

export const getAllServices = async (): Promise<Service[]> => {
    const snapshot = await getDocs(servicesCollection);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Service));
};

export const getServicesByDoctorId = async (doctorId: string): Promise<Service[]> => {
    const q = query(servicesCollection, where("doctorId", "==", doctorId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Service));
};

export const getServicesByIds = async (serviceIds: string[]): Promise<Service[]> => {
    if (serviceIds.length === 0) return [];
    const servicesPromises = serviceIds.map(sid => getDoc(doc(db, 'services', sid)));
    const servicesDocs = await Promise.all(servicesPromises);
    return servicesDocs.map(s => ({ id: s.id, ...s.data() } as Service)).filter(s => s.name);
};


export const createService = async (data: Omit<Service, 'id'>): Promise<Service> => {
    const docRef = await addDoc(servicesCollection, data);
    return { id: docRef.id, ...data };
};

export const updateService = async (id: string, data: Partial<Service>): Promise<void> => {
    const docRef = doc(db, 'services', id);
    await updateDoc(docRef, data);
};

export const deleteService = async (id: string): Promise<void> => {
    const docRef = doc(db, 'services', id);
    await deleteDoc(docRef);
};

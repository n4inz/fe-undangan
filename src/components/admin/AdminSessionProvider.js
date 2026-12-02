'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { Skeleton } from '@/components/ui/skeleton';
import styles from './AdminShell.module.css';

// Existing admin screens share axios. Google admins use their existing database
// session; password accounts continue using the existing API cookie.
export default function AdminSessionProvider({ sessionToken, children }) {
    const [ready, setReady] = useState(false);

    useEffect(() => {
        const interceptor = axios.interceptors.request.use((config) => {
            if (sessionToken && config.url?.startsWith(`${process.env.NEXT_PUBLIC_API_URL}/`)) {
                config.headers.Authorization = `Bearer ${sessionToken}`;
            }
            return config;
        });
        setReady(true);
        return () => axios.interceptors.request.eject(interceptor);
    }, [sessionToken]);

    if (!ready) {
        return (
            <>
                <p role="status" className="sr-only">Memuat panel admin…</p>
                <div className={`${styles.shell} motion-reduce:[&_.animate-pulse]:animate-none`} aria-hidden="true">
                    <div className={styles.header}>
                        <Skeleton className="h-10 w-20 rounded-lg xl:w-40" />
                        <Skeleton className="h-4 w-20" />
                    </div>
                    <div className={styles.sidebar}>
                        <Skeleton className="mx-auto my-4 size-24 rounded-full" />
                        <div className="space-y-4 p-6">
                            {Array.from({ length: 6 }, (_, index) => (
                                <div key={index} className="flex items-center gap-3">
                                    <Skeleton className="size-5" />
                                    <Skeleton className="h-4 w-32" />
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className={styles.content}>
                        <div className="space-y-4 p-4 sm:p-8">
                            <Skeleton className="h-6 w-40" />
                            <div className="space-y-4 rounded-lg border p-4 sm:p-6">
                                {Array.from({ length: 4 }, (_, index) => (
                                    <div key={index} className="space-y-2">
                                        <Skeleton className="h-4 w-28" />
                                        <Skeleton className="h-10 w-full" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </>
        );
    }
    return children;
}

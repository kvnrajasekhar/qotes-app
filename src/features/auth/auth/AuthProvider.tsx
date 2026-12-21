import { prepareAccountCache } from '../lib/accountCache';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';

import { registerAuthSessionCallbacks, type AuthTokens } from '../../../core/api/client';
import { authStorage } from '../../../shared/lib/storage';
import { SESSION_IDENTITY_KEY } from '../../../shared/lib/session';
import { refreshAccessToken } from '../api/authApi';
import { restoreSessionOnBoot } from '../lib/sessionBootstrap';
import { checkpointSessionWork, clearRecoveryMemory, setSessionRecovering } from '../../../shared/lib/sessionRecovery';

type AuthContextValue = {
    token: string | null;
    isReady: boolean;
    sessionExpired: boolean;
    recoverySaveFailed: boolean;
    retryRecoverySave: () => void;
    signIn: (tokens: AuthTokens | string) => Promise<void>;
    signOut: () => Promise<void>;
    expireSession: () => Promise<void>;
    clearSessionExpired: () => void;
};

const defaultValue: AuthContextValue = {
    token: null,
    isReady: false,
    sessionExpired: false,
    recoverySaveFailed: false,
    retryRecoverySave: () => undefined,
    signIn: async () => undefined,
    signOut: async () => undefined,
    expireSession: async () => undefined,
    clearSessionExpired: () => undefined,
};

const AuthContext = createContext<AuthContextValue>(defaultValue);

export function AuthProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    const [token, setToken] = useState<string | null>(null);
    const [isReady, setIsReady] = useState(false);
    const [sessionExpired, setSessionExpired] = useState(false);
    const [recoverySaveFailed, setRecoverySaveFailed] = useState(false);
    const sessionExpiredRef = useRef(false);

    const checkpointWork = useCallback(() => {
        setRecoverySaveFailed(!checkpointSessionWork());
        setSessionRecovering(true);
    }, []);

    const expireSession = useCallback(async () => {
        if (sessionExpiredRef.current) return;
        sessionExpiredRef.current = true;
        checkpointWork();
        try {
            await authStorage.clear();
        } finally {
            setToken(null);
            queryClient.clear();
            queryClient.setQueryData(SESSION_IDENTITY_KEY, null);
            setSessionExpired(true);
        }
    }, [queryClient, checkpointWork]);

    const clearSessionExpired = useCallback(() => {
        sessionExpiredRef.current = false;
        setSessionExpired(false);
    }, []);

    useEffect(() => {
        return registerAuthSessionCallbacks({
            onBeforeSessionExpired: checkpointWork,
            onTokensRefreshed: (tokens) => {
                sessionExpiredRef.current = false;
                setSessionExpired(false);
                setToken(tokens.accessToken);
            },
            onSessionExpired: expireSession,
        });
    }, [expireSession, checkpointWork]);

    useEffect(() => {
        let active = true;
        restoreSessionOnBoot({
            getTokens: authStorage.getTokens,
            refreshTokens: refreshAccessToken,
            clearTokens: authStorage.clear,
            isWeb: Platform.OS === 'web',
        })
            .then((restoredToken) => {
                if (active) {
                    if (restoredToken) prepareAccountCache(restoredToken);
                    setToken(restoredToken);
                }
            })
            .catch((error: unknown) => {
                console.error('Failed to restore authentication state.', error);
            })
            .finally(() => {
                if (active) setIsReady(true);
            });

        return () => {
            active = false;
        };
    }, []);

    const value = useMemo<AuthContextValue>(
        () => ({
            token,
            isReady,
            sessionExpired,
            recoverySaveFailed,
            retryRecoverySave: () => setRecoverySaveFailed(!checkpointSessionWork()),
            signIn: async (next: AuthTokens | string) => {
                const tokens: AuthTokens = typeof next === 'string' ? { accessToken: next } : next;
                prepareAccountCache(tokens.accessToken);
                await authStorage.setTokens(tokens.accessToken, tokens.refreshToken);
                setSessionRecovering(false);
                setRecoverySaveFailed(false);
                queryClient.clear();
                sessionExpiredRef.current = false;
                setSessionExpired(false);
                setToken(tokens.accessToken);
                void queryClient.invalidateQueries({ queryKey: SESSION_IDENTITY_KEY });
                void queryClient.invalidateQueries({ queryKey: ['feed'] });
            },
            signOut: async () => {
                clearRecoveryMemory();
                setRecoverySaveFailed(false);
                sessionExpiredRef.current = false;
                setSessionExpired(false);
                try {
                    await authStorage.clear();
                } finally {
                    setToken(null);
                    queryClient.setQueryData(SESSION_IDENTITY_KEY, null);
                }
            },
            expireSession,
            clearSessionExpired,
        }),
        [token, isReady, sessionExpired, recoverySaveFailed, queryClient, expireSession, clearSessionExpired],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
    return useContext(AuthContext);
}

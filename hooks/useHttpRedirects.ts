import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useServices } from '@/providers/ServicesProvider';

/**
 * RBAC note: every API call carries the JWT; when the role lacks a permission
 * the API answers 403 and the app shows E2 (SEG-403) without ending the session.
 */
export function useForbiddenRedirect() {
  const { http } = useServices();
  const router = useRouter();
  useEffect(
    () =>
      http.events.on('forbidden', ({ message }) => {
        router.push({ pathname: '/acceso-denegado', params: { motivo: message } });
      }),
    [http, router],
  );
}

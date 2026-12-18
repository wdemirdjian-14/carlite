'use client';
import { useTransition } from 'react';
import { useFormState } from 'react-dom';

/**
 * Équivalent de `useActionState` (React 19, utilisé par le code repris d'Alsimat) pour React 18 / Next 14 :
 * état renvoyé par l'action serveur + indicateur « en cours ».
 */
export function useActionState<S, P>(action: (state: S, payload: P) => Promise<S>, initial: S): [S, (payload: P) => void, boolean] {
  const [state, dispatch] = useFormState(action as any, initial as any);
  const [pending, start] = useTransition();
  return [state as S, (payload: P) => start(() => (dispatch as any)(payload)), pending];
}

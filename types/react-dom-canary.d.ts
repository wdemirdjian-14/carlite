// Hooks de formulaires fournis par le React embarqué de Next 14 (App Router), absents des types React 18.
import 'react-dom';

declare module 'react-dom' {
  function useFormState<State, Payload>(
    action: (state: Awaited<State>, payload: Payload) => State | Promise<State>,
    initialState: Awaited<State>,
    permalink?: string
  ): [state: Awaited<State>, dispatch: (payload: Payload) => void];
  function useFormStatus(): { pending: boolean; data: FormData | null; method: string | null; action: string | ((fd: FormData) => void | Promise<void>) | null };
}

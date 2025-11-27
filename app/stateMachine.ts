import { createMachine, assign, fromPromise, type ActorRefFrom } from 'xstate';

interface MachineContext {
  completion: string;
  error: string;
}

type ContinueClickedEvent = {
  type: 'CONTINUE_CLICKED';
  currentContent: string;
};

type MachineEvents =
  | ContinueClickedEvent
  | { type: 'DONE' }
  | { type: 'RESOLVE'; output: string }
  | { type: 'REJECT'; error: unknown };

export const continueWritingMachine = createMachine(
  {
    /** @xstate-layout N4IgpgJg5mDOIC5QGMD2A7ALgS3QVzAHUAnbHdKAOmwgBswBiAYQHkA5AFQEk2BVAUQD6TADJcmAaX4ARANoAGALqJQAB1Swy2DCpAAPRAGZ5AJkqGArAEYLANgDs9wyYsAWea4A0IAJ6JXVuYmAJwuNqYOtq52AL4x3mhYuAQkWhSUAGZgmMgAFrhQDBAYYNToAG6oANalieQppORUWTn5FAi4lcgAhjgYCooDuuqafei6Bgj2FoaU8nYAHK7BC7bBwfLyVt5+CFZWrnOrtvLOFqdW0-ZxCRj1RI0Fmdl5BQxgxMSoxJSqtL0Zb4AW0odWSDzSzRebSgHQqqB6YwGQyQIBGWh0qMm01m81sSxWaw2Wx2iBMZgW5OMlIs9mJVlsNxAYPwEKalDwqggvQK-AgZG+DGk7H4KLUGgx4yxiFW8kooUswVpp3s7gWpIQJnm5nOCxWJlcJicFiZLIakMy3WwtDwxEYrE4PAEwjEkhkYrRErGE0QOLmi2Wq3Wm22vkQAFoTLZKIaFlZNgbllFbG44vEQOhUBA4LozWyCsMvdopaBJlYjZQDSnXIbLk4DYYNeH9rMTutyQdpvIU1ZTXdwal2TR6IXRsWfXtppXXNXa45nK5G2GEMtK8ErOsFvI6Zt7Jc+0lWYOni1XhRR5KJ9ZDrYHPJibYbK4Furl5dKAt7LZDO4H85VQe9zHuknLck0fICsQF7etKCDBCm5j2CYhhIRueryKsGoHHKFh2CExh7oaM6AQOjzpBkVo2na0HjrB8EWIhyGoSsGyYcuzYLDGKaWIYt6rIYhjBIYCxpjEQA */
    id: 'continueWriting',
    types: {} as {
      context: MachineContext;
      events: MachineEvents;
    },
    context: {
      completion: '',
      error: '',
    },
    initial: 'idle',
    states: {
      idle: {
        on: {
          CONTINUE_CLICKED: 'fetching',
        },
      },
      fetching: {
        invoke: {
          src: 'fetchCompletion',
          input: ({ event }) => {
            if (event.type === 'CONTINUE_CLICKED') {
              return { currentContent: event.currentContent };
            }
            return { currentContent: '' };
          },
          onDone: {
            target: 'updatingEditor',
            actions: assign({
              completion: ({ event }) => event.output,
              error: '',
            }),
          },
          onError: {
            target: 'failure',
            actions: assign({
              error: ({ event }) => String(event.error),
            }),
          },
        },
      },
      updatingEditor: {
        on: {
          DONE: 'idle',
        },
      },
      failure: {
        on: {
          CONTINUE_CLICKED: 'fetching',
        },
      },
    },
  },
  {
    actors: {
      fetchCompletion: fromPromise(async ({ input }: { input: { currentContent: string } }) => {
        const response = await fetch('/api/continue-writing', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ content: input.currentContent }),
        });

        if (!response.ok) {
          throw new Error('Failed to fetch completion');
        }

        const data = await response.json();
        return data.completion;
      }),
    },
  }
);

export type ContinueWritingActor = ActorRefFrom<typeof continueWritingMachine>;
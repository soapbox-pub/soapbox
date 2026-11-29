import { describe, expect, it } from 'vitest';

import { MARKER_FETCH_SUCCESS } from '@/actions/markers.ts';
import { NOTIFICATIONS_EXPAND_SUCCESS, NOTIFICATIONS_UPDATE } from '@/actions/notifications.ts';

import reducer from './notifications.ts';

const mention = (id: string) => ({
  id,
  type: 'mention',
  created_at: '2026-11-28T12:00:00.000Z',
  account: { id: 'account' },
  status: { id: `status-${id}` },
});

const expanded = (ids: string[]) => reducer(undefined, {
  type: NOTIFICATIONS_EXPAND_SUCCESS,
  notifications: ids.map(mention),
  next: null,
});

const ids = (state: ReturnType<typeof reducer>) => state.items.map(item => item.id);

const UUID_1 = '01a2201c-c3dd-74d6-bb81-95c5cd9095fc';
const UUID_2 = '01a2207a-7148-7030-900d-b34078f4f4a7';
const UUID_3 = '01a22558-82f8-70a4-9233-1d7abbb3ce56';
const UUID_4 = '01a2256f-3cae-72be-8ae7-718015583eab';

describe('notifications reducer', () => {
  describe('sorting', () => {
    it('sorts a fetched page of UUID IDs newest first', () => {
      const state = expanded([UUID_2, UUID_4, UUID_1, UUID_3]);
      expect(ids(state)).toEqual([UUID_4, UUID_3, UUID_2, UUID_1]);
    });

    it('puts a streamed notification with a newer UUID ID on top', () => {
      const state = reducer(expanded([UUID_3, UUID_2, UUID_1]), {
        type: NOTIFICATIONS_UPDATE,
        notification: mention(UUID_4),
      });
      expect(ids(state)).toEqual([UUID_4, UUID_3, UUID_2, UUID_1]);
    });

    it('sorts numeric IDs of different lengths by value', () => {
      const state = expanded(['9', '100', '10', '99']);
      expect(ids(state)).toEqual(['100', '99', '10', '9']);
    });

    it('puts a streamed notification with a longer numeric ID on top', () => {
      const state = reducer(expanded(['99', '98']), {
        type: NOTIFICATIONS_UPDATE,
        notification: mention('100'),
      });
      expect(ids(state)).toEqual(['100', '99', '98']);
    });
  });

  describe('unread count from the notifications marker', () => {
    const marker = (lastReadId?: string | number | null) => ({
      type: MARKER_FETCH_SUCCESS,
      marker: lastReadId === undefined ? {} : { notifications: { last_read_id: lastReadId } },
    });

    it('counts the UUID IDs newer than the last read one', () => {
      const state = reducer(expanded([UUID_1, UUID_2, UUID_3, UUID_4]), marker(UUID_2));
      expect(state.unread).toBe(2);
      expect(state.lastRead).toBe(UUID_2);
    });

    it('counts the numeric IDs newer than the last read one, across lengths', () => {
      const state = reducer(expanded(['8', '9', '10', '100']), marker('9'));
      expect(state.unread).toBe(2);
    });

    it('counts nothing when the newest notification has been read', () => {
      const state = reducer(expanded([UUID_1, UUID_2]), marker(UUID_2));
      expect(state.unread).toBe(0);
    });

    it('counts every notification when nothing has been read', () => {
      const state = reducer(expanded([UUID_1, UUID_2, UUID_3]), marker());
      expect(state.unread).toBe(3);
      expect(state.lastRead).toBe(-1);
    });

    it('counts every notification when the last read ID is null', () => {
      const state = reducer(expanded([UUID_1, UUID_2]), marker(null));
      expect(state.unread).toBe(2);
      expect(state.lastRead).toBe(-1);
    });

    it('accepts a last read ID sent as a number', () => {
      const state = reducer(expanded(['8', '9', '10', '100']), marker(9));
      expect(state.unread).toBe(2);
      expect(state.lastRead).toBe('9');
    });

    it('leaves the state alone when the last read ID is empty', () => {
      const before = expanded([UUID_1, UUID_2]);
      expect(reducer(before, marker(''))).toBe(before);
    });
  });
});

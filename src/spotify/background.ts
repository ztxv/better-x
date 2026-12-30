import { parseClientId, PLUGINS_KEY } from '../plugins/state';
import type { Request } from '../types/model';
import { connectSpotify, SpotifyConnectError } from './auth';
import { createSpotifyService } from './service';
import { parseCommand, SPOTIFY_AUTH_KEY } from './types';

/** The Spotify requests an X tab's content script may send. Connecting is for the panel only. */
export const SPOTIFY_CONTENT_REQUESTS: readonly Request['type'][] = [
  'spotifyState',
  'spotifyCommand',
  'spotifyArt',
];

/** The worker half of the Spotify plugin: answers its requests, null for any other. */
export function startSpotifyBackground(): (message: Request) => Promise<unknown> | null {
  const spotify = createSpotifyService();
  // Connecting, disconnecting or a new Client ID must show in the player at once.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes[SPOTIFY_AUTH_KEY] || changes[PLUGINS_KEY])) spotify.reset();
  });

  async function connect(input: unknown) {
    const clientId = parseClientId(String(input ?? ''));
    if (!clientId) throw new Error('That is not a Spotify Client ID.');
    try {
      const auth = await connectSpotify(clientId);
      return { user: auth.user ?? null };
    } catch (problem) {
      throw new Error(
        problem instanceof SpotifyConnectError
          ? problem.message
          : 'Could not connect to Spotify. Try again.',
      );
    }
  }

  return (message) => {
    switch (message.type) {
      case 'spotifyState':
        return Promise.resolve(spotify.state());
      case 'spotifyArt':
        return Promise.resolve(spotify.cover(message.url));
      case 'spotifyCommand': {
        const command = parseCommand(message.command);
        if (!command) return Promise.reject(new Error('Invalid command.'));
        return Promise.resolve(spotify.command(command));
      }
      case 'spotifyConnect':
        return connect(message.clientId);
      default:
        return null;
    }
  };
}

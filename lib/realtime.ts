import Ably from 'ably';

const rest = process.env.ABLY_API ? new Ably.Rest(process.env.ABLY_API) : null;

export const listChannel = (listId: string) => `list-${listId}`;
export const userChannel = (userId: string) => `user-${userId}`;

/** Сбой доставки не должен ломать само действие: данные уже сохранены, экран обновится при следующем открытии. */
export async function publish(channel: string, name: string, data: unknown) {
  if (!rest) return;
  try {
    await rest.channels.get(channel).publish(name, data);
  } catch (error) {
    console.error('Ably publish failed', error);
  }
}

/** Временный токен: слушать можно только свои события и один открытый список. */
export async function createToken(userId: string, listId?: string) {
  if (!rest) return null;
  const capability: Record<string, string[]> = { [userChannel(userId)]: ['subscribe'] };
  if (listId) capability[listChannel(listId)] = ['subscribe'];
  return rest.auth.createTokenRequest({
    clientId: userId,
    ttl: 60 * 60 * 1000,
    capability: JSON.stringify(capability),
  });
}

// Extracts an unread counter from a page title. Supported shapes:
//   "(3) Inbox" and "[12] Chat"
//   "1 unread message - Site", "Room - 1 unread message - Site", "5 unread messages - ..." (Rocket.Chat, English)
//   "1 mensagem não lida - ..." and "5 mensagens não lidas - ..." (Rocket.Chat, Portuguese)
export function unreadFromTitle(title: string): number {
  const bracket = /^\s*[(\[](\d{1,4})\+?[)\]]/.exec(title);
  if (bracket) return parseInt(bracket[1], 10);
  const words = /(?:^|\s)(\d{1,4})\+?\s+(?:unread\s+messages?|mensage(?:m|ns)\s+n[ãa]o\s+lidas?)\b/i.exec(title);
  return words ? parseInt(words[1], 10) : 0;
}

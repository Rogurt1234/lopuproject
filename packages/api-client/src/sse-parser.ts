export type SseFrame = { event: string; data?: string; id?: string; retry?: number };
export class SseParser {
  private buffer = '';
  private data: string[] = [];
  private event = '';
  private id: string | undefined;
  private retry: number | undefined;
  private characters = 0;
  constructor(private readonly maxCharacters = 8 * 1024 * 1024) {}
  feed(text: string, eof = false) {
    this.buffer += text;
    const frames: SseFrame[] = [];
    let start = 0;
    for (let index = 0; index < this.buffer.length; index++) {
      const character = this.buffer[index];
      if (character !== '\n' && character !== '\r') continue;
      if (character === '\r' && index === this.buffer.length - 1 && !eof) break;
      const line = this.buffer.slice(start, index);
      if (character === '\r' && this.buffer[index + 1] === '\n') index++;
      start = index + 1;
      this.characters += line.length;
      if (this.characters > this.maxCharacters) throw new Error('STREAM_FRAME_TOO_LARGE');
      if (!line) {
        if (this.data.length || this.id !== undefined || this.retry !== undefined)
          frames.push({
            event: this.event || 'message',
            ...(this.data.length ? { data: this.data.join('\n') } : {}),
            ...(this.id !== undefined ? { id: this.id } : {}),
            ...(this.retry !== undefined ? { retry: this.retry } : {}),
          });
        this.data = [];
        this.event = '';
        this.id = undefined;
        this.retry = undefined;
        this.characters = 0;
      } else if (!line.startsWith(':')) {
        const colon = line.indexOf(':'),
          field = colon < 0 ? line : line.slice(0, colon);
        let value = colon < 0 ? '' : line.slice(colon + 1);
        if (value.startsWith(' ')) value = value.slice(1);
        if (field === 'data') this.data.push(value);
        else if (field === 'event') this.event = value;
        else if (field === 'id' && !value.includes('\0')) this.id = value;
        else if (field === 'retry' && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)))
          this.retry = Number(value);
      }
    }
    this.buffer = this.buffer.slice(start);
    if (this.buffer.length + this.characters > this.maxCharacters)
      throw new Error('STREAM_FRAME_TOO_LARGE');
    return frames;
  }
}

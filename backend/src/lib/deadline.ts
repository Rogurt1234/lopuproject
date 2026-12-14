export async function within<T>(work: Promise<T>, milliseconds: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('OPERATION_TIMEOUT')), milliseconds);
        timer.unref();
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function withOutboundDeadline<T>(
  work: (signal: AbortSignal) => Promise<T>,
  milliseconds = 8000,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(() => work(controller.signal)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => {
            const error = new DOMException(
              'Outbound attempt exceeded its deadline.',
              'TimeoutError',
            );
            reject(error);
            controller.abort(error);
          },
          Math.min(8000, Math.max(1, milliseconds)),
        );
        timer.unref();
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// The fetch helper's Readable/Writable key filter drops null-only properties:
// NonNullable<null> is never, which matches its opposite-direction marker.
// Directional markers preserve those keys and are unwrapped by the same helper.
// They exist only in TypeScript; no marker is sent or returned over HTTP.
type PreserveNull<Value, Direction extends '$read' | '$write'> = Value extends null
  ? { readonly [Key in Direction]: null }
  : Value extends object
    ? { [Key in keyof Value]: PreserveNull<Value[Key], Direction> }
    : Value;

export type MoneyMedia = 'application/vnd.hommik.v2+json';
type BodyWithMedia<Body, Media extends string> = Body extends { content: infer Content }
  ? Media extends keyof Content
    ? Omit<Body, 'content'> & { content: Pick<Content, Media> }
    : Body
  : Body;

export type WireOperation<Operation, BodyMedia extends string = 'application/json'> = {
  [Key in keyof Operation]: Key extends 'responses'
    ? PreserveNull<Operation[Key], '$read'>
    : Key extends 'requestBody'
      ? PreserveNull<BodyWithMedia<Operation[Key], BodyMedia>, '$write'>
      : Key extends 'parameters'
        ? PreserveNull<Operation[Key], '$write'>
        : Operation[Key];
};
export type WirePaths<Paths, BodyMedia extends string = 'application/json'> = {
  [Path in keyof Paths]: {
    [Method in keyof Paths[Path]]: WireOperation<Paths[Path][Method], BodyMedia>;
  };
};
type MoneyMethods<Path> = {
  [Method in keyof Path as NonNullable<Path[Method]> extends {
    requestBody: { content: { [Media in MoneyMedia]: unknown } };
  }
    ? Method
    : never]: WireOperation<Path[Method], MoneyMedia>;
};
export type MoneyPaths<Paths> = {
  [Path in keyof Paths as keyof MoneyMethods<Paths[Path]> extends never
    ? never
    : Path]: MoneyMethods<Paths[Path]>;
};

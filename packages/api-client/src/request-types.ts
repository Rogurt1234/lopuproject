type QueryWithout<Query, Keys extends PropertyKey, Overrides extends object> = [
  NonNullable<Query>,
] extends [never]
  ? never
  : keyof (Omit<NonNullable<Query>, Keys | keyof Overrides> & Overrides) extends never
    ? never
    : Omit<NonNullable<Query>, Keys | keyof Overrides> & Overrides;
export type LegacyRequest<
  Options,
  CanonicalKeys extends PropertyKey,
  Overrides extends object = {},
> = {
  [Key in keyof Options]: Key extends 'params'
    ? {
        [Parameter in keyof NonNullable<Options[Key]>]: Parameter extends 'query'
          ? QueryWithout<NonNullable<Options[Key]>[Parameter], CanonicalKeys, Overrides>
          : NonNullable<Options[Key]>[Parameter];
      }
    : Options[Key];
};

// Preserve the relationship between an onboarding path and its section body.
export type RequestByPathBody<Options, Parameter extends string, Value extends string, Body> = Omit<
  Options,
  'params' | 'body'
> & {
  params: Omit<Options extends { params: infer Params } ? Params : never, 'path'> & {
    path: Omit<Options extends { params: { path: infer Path } } ? Path : never, Parameter> & {
      [Key in Parameter]: Value;
    };
  };
  body: Body;
};

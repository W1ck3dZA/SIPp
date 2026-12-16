export type User = {
  id: string;
  email: string;
  name: string;
  priv_level: 'admin' | 'user';
  created: string;
  updated: string;
};

export type UserInput = {
  email: string;
  name: string;
  priv_level: 'admin' | 'user';
  password: string;
};

export type UserPatch = Partial<Omit<UserInput, 'password'>> & {
  password?: string;
  current_password?: string;
};

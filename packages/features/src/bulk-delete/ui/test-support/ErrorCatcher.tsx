import type { PropsWithChildren, ReactNode } from 'react';

import { Component } from 'react';

interface State {
  digest: string | null;
}

const getDigest = (error: unknown): string =>
  error instanceof Error && 'digest' in error ? String(error.digest) : 'no digest';

export class ErrorCatcher extends Component<PropsWithChildren, State> {
  constructor(props: PropsWithChildren) {
    super(props);
    this.state = { digest: null };
  }

  static getDerivedStateFromError(error: unknown): State {
    return { digest: getDigest(error) };
  }

  override render(): ReactNode {
    return this.state.digest === null ? this.props.children : <p>{this.state.digest}</p>;
  }
}

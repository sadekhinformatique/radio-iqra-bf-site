/// <reference types="astro/client" />

import type { SessionPayload } from './lib/auth';

declare global {
  namespace App {
    interface Locals {
      /** Session administrateur valide, posée par le middleware sur /admin. */
      session?: SessionPayload;
    }
  }
}

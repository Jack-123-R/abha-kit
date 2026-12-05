export type AbdmEnvironment = "sandbox" | "production";

export interface AbhaKitConfig {
  clientId: string;
  clientSecret: string;
  environment?: AbdmEnvironment;
  /** Override the gateway base URL (session tokens). */
  gatewayBaseUrl?: string;
  /** Override the ABHA base URL (enrollment and profile APIs). */
  abhaBaseUrl?: string;
  /** X-CM-ID header. Defaults to "sbx" in sandbox. */
  cmId?: string;
}

export interface OtpRequestResult {
  txnId: string;
  message?: string;
}

export interface AbhaProfile {
  ABHANumber?: string;
  phrAddress?: string[];
  firstName?: string;
  middleName?: string;
  lastName?: string;
  dob?: string;
  gender?: string;
  mobile?: string;
  [key: string]: unknown;
}

export interface EnrolResult {
  message?: string;
  txnId: string;
  tokens?: {
    token: string;
    expiresIn?: number;
    refreshToken?: string;
    refreshExpiresIn?: number;
  };
  ABHAProfile?: AbhaProfile;
  isNew?: boolean;
}

export interface LoginVerifyResult {
  txnId?: string;
  authResult?: string;
  message?: string;
  token?: string;
  expiresIn?: number;
  refreshToken?: string;
  accounts?: AbhaProfile[];
  [key: string]: unknown;
}

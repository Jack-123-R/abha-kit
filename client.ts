import { randomUUID } from "node:crypto";
import { encryptWithAbdmKey } from "./crypto";
import type {
  AbhaKitConfig,
  EnrolResult,
  LoginVerifyResult,
  OtpRequestResult,
} from "./types";

const DEFAULTS = {
  sandbox: {
    gatewayBaseUrl: "https://dev.abdm.gov.in/api/hiecm/gateway/v3",
    abhaBaseUrl: "https://abhasbx.abdm.gov.in/abha/api/v3",
    cmId: "sbx",
  },
  production: {
    gatewayBaseUrl: "https://live.abdm.gov.in/api/hiecm/gateway/v3",
    abhaBaseUrl: "https://abha.abdm.gov.in/abha/api/v3",
    cmId: "abdm",
  },
} as const;

export class AbdmError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
    this.name = "AbdmError";
  }
}

export class AbhaClient {
  private readonly gatewayBaseUrl: string;
  private readonly abhaBaseUrl: string;
  private readonly cmId: string;
  private token?: { value: string; expiresAt: number };
  private publicKey?: string;

  constructor(private readonly config: AbhaKitConfig) {
    const env = DEFAULTS[config.environment ?? "sandbox"];
    this.gatewayBaseUrl = config.gatewayBaseUrl ?? env.gatewayBaseUrl;
    this.abhaBaseUrl = config.abhaBaseUrl ?? env.abhaBaseUrl;
    this.cmId = config.cmId ?? env.cmId;
  }

  /** Gets a gateway session token, cached until shortly before it expires. */
  async getSessionToken(): Promise<string> {
    if (this.token && Date.now() < this.token.expiresAt) return this.token.value;

    const res = await this.request<{ accessToken: string; expiresIn: number }>(
      `${this.gatewayBaseUrl}/sessions`,
      {
        clientId: this.config.clientId,
        clientSecret: this.config.clientSecret,
        grantType: "client_credentials",
      },
      { auth: false },
    );

    this.token = {
      value: res.accessToken,
      expiresAt: Date.now() + Math.max(res.expiresIn - 60, 30) * 1000,
    };
    return res.accessToken;
  }

  /** Fetches the ABDM public key used to encrypt Aadhaar numbers and OTPs. */
  async getPublicKey(): Promise<string> {
    if (this.publicKey) return this.publicKey;
    const res = await this.request<{ publicKey: string }>(
      `${this.abhaBaseUrl}/profile/public/certificate`,
      undefined,
      { method: "GET" },
    );
    this.publicKey = res.publicKey;
    return res.publicKey;
  }

  async encrypt(value: string): Promise<string> {
    return encryptWithAbdmKey(value, await this.getPublicKey());
  }

  // ---------- ABHA creation (Aadhaar OTP) ----------

  /** Step 1: send an Aadhaar OTP to the mobile linked with the Aadhaar. */
  async requestAadhaarOtp(aadhaarNumber: string): Promise<OtpRequestResult> {
    return this.request<OtpRequestResult>(`${this.abhaBaseUrl}/enrollment/request/otp`, {
      txnId: "",
      scope: ["abha-enrol"],
      loginHint: "aadhaar",
      loginId: await this.encrypt(aadhaarNumber),
      otpSystem: "aadhaar",
    });
  }

  /** Step 2: verify the OTP and create (or fetch) the ABHA. */
  async enrolByAadhaar(params: {
    txnId: string;
    otp: string;
    mobile: string;
  }): Promise<EnrolResult> {
    return this.request<EnrolResult>(`${this.abhaBaseUrl}/enrollment/enrol/byAadhaar`, {
      authData: {
        authMethods: ["otp"],
        otp: {
          txnId: params.txnId,
          otpValue: await this.encrypt(params.otp),
          mobile: params.mobile,
        },
      },
      consent: { code: "abha-enrollment", version: "1.4" },
    });
  }

  // ---------- ABHA verification (login with ABHA number) ----------

  /** Sends an OTP to verify an existing ABHA number. */
  async requestAbhaLoginOtp(
    abhaNumber: string,
    otpSystem: "aadhaar" | "abdm" = "abdm",
  ): Promise<OtpRequestResult> {
    return this.request<OtpRequestResult>(`${this.abhaBaseUrl}/profile/login/request/otp`, {
      scope: ["abha-login", otpSystem === "aadhaar" ? "aadhaar-verify" : "mobile-verify"],
      loginHint: "abha-number",
      loginId: await this.encrypt(abhaNumber),
      otpSystem,
    });
  }

  /** Verifies the login OTP. A successful result means the ABHA is verified. */
  async verifyAbhaLoginOtp(
    params: { txnId: string; otp: string },
    otpSystem: "aadhaar" | "abdm" = "abdm",
  ): Promise<LoginVerifyResult> {
    return this.request<LoginVerifyResult>(`${this.abhaBaseUrl}/profile/login/verify`, {
      scope: ["abha-login", otpSystem === "aadhaar" ? "aadhaar-verify" : "mobile-verify"],
      authData: {
        authMethods: ["otp"],
        otp: { txnId: params.txnId, otpValue: await this.encrypt(params.otp) },
      },
    });
  }

  // ---------- internals ----------

  private async request<T>(
    url: string,
    body?: unknown,
    opts: { method?: "GET" | "POST"; auth?: boolean } = {},
  ): Promise<T> {
    const method = opts.method ?? "POST";
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "REQUEST-ID": randomUUID(),
      TIMESTAMP: new Date().toISOString(),
      "X-CM-ID": this.cmId,
    };
    if (opts.auth !== false) {
      headers.Authorization = `Bearer ${await this.getSessionToken()}`;
    }

    const res = await fetch(url, {
      method,
      headers,
      body: method === "POST" && body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      // leave as text
    }

    if (!res.ok) {
      throw new AbdmError(`ABDM request failed: ${method} ${url} (${res.status})`, res.status, parsed);
    }
    return parsed as T;
  }
}

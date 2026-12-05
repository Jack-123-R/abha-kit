# abha-kit

A small TypeScript client for ABDM Milestone 1 (M1): creating an ABHA through Aadhaar OTP and verifying an existing ABHA number.

Every clinic software team in India that wants to join the Ayushman Bharat Digital Mission has to write this same code. It means handling gateway sessions, the required headers, RSA-OAEP encryption of Aadhaar numbers and OTPs, and the request shapes for each step. This library packages that up so smaller teams can skip the boilerplate.

Maintained by [AasaanOp](https://aasaanop.com), a clinic and hospital management platform for Tier 2 and Tier 3 cities in India.

## Status

Early (v0.1). Built and tested against the ABDM **sandbox**. ABDM changes its APIs from time to time, so check the endpoints against the current ABDM documentation before you go to production. You can override every base URL through the config.

## What it covers

- Gateway session token, cached until it expires
- Fetching the ABDM public key and encrypting values with it (RSA/ECB/OAEPWithSHA-1AndMGF1Padding)
- ABHA creation: request an Aadhaar OTP, then enrol by Aadhaar
- ABHA verification: request a login OTP for an ABHA number, then verify it
- `REQUEST-ID`, `TIMESTAMP` and `X-CM-ID` headers on every call
- Typed errors (`AbdmError`) that include the ABDM response body

No runtime dependencies. Needs Node 20 or newer.

## Install

```bash
git clone https://github.com/<your-org>/abha-kit.git
cd abha-kit
npm install
npm run build
```

## Usage

```ts
import { AbhaClient } from "abha-kit";

const abdm = new AbhaClient({
  clientId: process.env.ABDM_CLIENT_ID!,
  clientSecret: process.env.ABDM_CLIENT_SECRET!,
  environment: "sandbox",
});

// Create an ABHA
const { txnId } = await abdm.requestAadhaarOtp("XXXXXXXXXXXX");
const result = await abdm.enrolByAadhaar({ txnId, otp: "123456", mobile: "9XXXXXXXXX" });
console.log(result.ABHAProfile?.ABHANumber);

// Verify an existing ABHA
const login = await abdm.requestAbhaLoginOtp("91-XXXX-XXXX-XXXX");
const verified = await abdm.verifyAbhaLoginOtp({ txnId: login.txnId, otp: "123456" });
console.log(verified.authResult);
```

## Run the examples

```bash
cp .env.example .env      # add your sandbox client ID and secret
npm run build
npm run example:create
npm run example:verify
```

## Security notes

- Never commit `.env` or real credentials. They're already in `.gitignore`.
- Aadhaar numbers and OTPs are encrypted before they leave your server, but your own logs can still leak them. Don't log request bodies.
- Get patient consent before creating an ABHA for them.

## Roadmap

- Mobile number OTP flow and ABHA address creation
- Profile fetch and ABHA card download
- Token refresh helpers
- Later milestones (M2 linking, M3 consent) if there is interest

## Contributing

Issues and pull requests are welcome, especially from other teams building on ABDM.

## License

MIT

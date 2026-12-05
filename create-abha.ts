import { createInterface } from "node:readline/promises";
import { AbhaClient } from "../src";

async function main() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const client = new AbhaClient({
    clientId: required("ABDM_CLIENT_ID"),
    clientSecret: required("ABDM_CLIENT_SECRET"),
    environment: "sandbox",
  });

  const aadhaar = await rl.question("Aadhaar number: ");
  const { txnId, message } = await client.requestAadhaarOtp(aadhaar.trim());
  console.log(message ?? "OTP sent");

  const otp = await rl.question("OTP: ");
  const mobile = await rl.question("Mobile number for ABHA: ");
  const result = await client.enrolByAadhaar({ txnId, otp: otp.trim(), mobile: mobile.trim() });

  console.log("ABHA number:", result.ABHAProfile?.ABHANumber);
  console.log("ABHA address:", result.ABHAProfile?.phrAddress?.[0]);
  console.log("New account:", result.isNew);
  rl.close();
}

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name} in environment`);
  return v;
}

main().catch((err) => {
  console.error(err.body ?? err);
  process.exit(1);
});

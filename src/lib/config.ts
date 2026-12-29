/** Organisation details printed on receipts and bills. Configure per deployment. */
export const HOSPITAL = {
  name: process.env.HOSPITAL_NAME ?? "CarePoint Hospital",
  address: process.env.HOSPITAL_ADDRESS ?? "Configure HOSPITAL_ADDRESS in the environment",
  phone: process.env.HOSPITAL_PHONE ?? "",
};

export const APP_NAME = "CarePoint HMS";

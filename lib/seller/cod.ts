// COD money the couriers collected for parcels booked on the platform's accounts, not yet sent to the seller.
export const codDueWhere = { viaWallet: true, paymentType: "COD", status: "DELIVERED", codPayoutId: null, awb: { not: null } } as const;

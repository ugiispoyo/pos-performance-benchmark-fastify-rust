import type {
  ObjectId,
  Long,
  Int32,
} from "mongodb";

// ==========================================
// REQUEST MODELS
// ==========================================

export interface TransactionAddonInput {
  addonId: string;
  name: string;
  price: number;
}

export interface TransactionItemInput {
  productId: string;
  productName: string;

  variantId: string;
  variantName: string;

  sku: string;

  price: number;
  cost: number;
  qty: number;

  addons: TransactionAddonInput[];
}

export interface CreateTransactionInput {
  tenantId: string;
  branchId: string;

  invoiceNumber: string;

  statusPayment: "paid";
  statusOrder: "done";

  paymentMethod: "cash" | "qris" | "debit";

  tenant: {
    name: string;
    email: string;
    phone: string;
    plan: string;
  };

  branch: {
    name: string;
    phone: string;
  };

  cashier: {
    id: string;
    name: string;
    email: string;
  };

  customer: {
    name: string;
  };

  items: TransactionItemInput[];

  discountAmount: number;
  taxRate: number;
  paidAmount: number;
}

// ==========================================
// DATABASE MODELS
// ==========================================

export interface TransactionAddonDocument {
  addonId: ObjectId;
  name: string;
  price: Long;
}

export interface TransactionItemDocument {
  productId: ObjectId;
  productName: string;

  variantId: ObjectId;
  variantName: string;

  sku: string;

  price: Long;
  cost: Long;
  qty: Int32;

  addons: TransactionAddonDocument[];

  subtotal: Long;
}

export interface TransactionDocument {
  _id?: ObjectId;

  tenantId: ObjectId;
  branchId: ObjectId;

  invoiceNumber: string;

  originalInvoiceNumber: string;
  splitGroupId: string;
  splitSequence: Int32;
  splitGroupCount: Int32;

  statusPayment: string;
  statusOrder: string;
  paymentMethod: string;

  tenant: CreateTransactionInput["tenant"];

  branch: CreateTransactionInput["branch"];

  cashier: {
    id: ObjectId;
    name: string;
    email: string;
  };

  customer: CreateTransactionInput["customer"];

  items: TransactionItemDocument[];

  totalQty: Int32;

  summary: {
    subtotal: Long;
    discountAmount: Long;
    appliedDiscounts: [];

    tax: {
      isEnabled: boolean;
      rate: Int32;
      amount: Long;
    };

    total: Long;
  };

  payment: {
    paidAmount: Long;
    changeAmount: Long;
  };

  statusHistory: {
    statusPayment: string;
    timestamp: Date;
  }[];

  createdAt: Date;
  updatedAt: Date;
}
use mongodb::bson::{
    oid::ObjectId,
    DateTime,
    Document,
};

use serde::{
    Deserialize,
    Serialize,
};

// ==========================================
// 1. REQUEST MODELS
// ==========================================

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionAddonInput {
    pub addon_id: String,
    pub name: String,
    pub price: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionItemInput {
    pub product_id: String,
    pub product_name: String,

    pub variant_id: String,
    pub variant_name: String,

    pub sku: String,

    pub price: i64,
    pub cost: i64,
    pub qty: i32,

    pub addons: Vec<TransactionAddonInput>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TenantSnapshot {
    pub name: String,
    pub email: String,
    pub phone: String,
    pub plan: String,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BranchSnapshot {
    pub name: String,
    pub phone: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CashierInput {
    pub id: String,
    pub name: String,
    pub email: String,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomerSnapshot {
    pub name: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PaymentMethod {
    Cash,
    Qris,
    Debit,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PaymentStatus {
    Paid,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OrderStatus {
    Done,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateTransactionInput {
    pub tenant_id: String,
    pub branch_id: String,

    pub invoice_number: String,

    pub status_payment: PaymentStatus,
    pub status_order: OrderStatus,
    pub payment_method: PaymentMethod,

    pub tenant: TenantSnapshot,
    pub branch: BranchSnapshot,
    pub cashier: CashierInput,
    pub customer: CustomerSnapshot,

    pub items: Vec<TransactionItemInput>,

    pub discount_amount: i64,
    pub tax_rate: i32,
    pub paid_amount: i64,
}

// ==========================================
// 2. DATABASE MODELS
// ==========================================

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionAddonDocument {
    pub addon_id: ObjectId,
    pub name: String,
    pub price: i64,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionItemDocument {
    pub product_id: ObjectId,
    pub product_name: String,

    pub variant_id: ObjectId,
    pub variant_name: String,

    pub sku: String,

    pub price: i64,
    pub cost: i64,
    pub qty: i32,

    pub addons: Vec<TransactionAddonDocument>,

    pub subtotal: i64,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CashierSnapshot {
    pub id: ObjectId,
    pub name: String,
    pub email: String,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionTax {
    pub is_enabled: bool,
    pub rate: i32,
    pub amount: i64,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionSummary {
    pub subtotal: i64,
    pub discount_amount: i64,

    pub applied_discounts: Vec<Document>,

    pub tax: TransactionTax,
    pub total: i64,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionPayment {
    pub paid_amount: i64,
    pub change_amount: i64,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StatusHistory {
    pub status_payment: String,
    pub timestamp: DateTime,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionDocument {
    #[serde(
        rename = "_id",
        skip_serializing_if = "Option::is_none"
    )]
    pub id: Option<ObjectId>,

    pub tenant_id: ObjectId,
    pub branch_id: ObjectId,

    pub invoice_number: String,
    pub original_invoice_number: String,

    pub split_group_id: String,
    pub split_sequence: i32,
    pub split_group_count: i32,

    pub status_payment: String,
    pub status_order: String,
    pub payment_method: String,

    pub tenant: TenantSnapshot,
    pub branch: BranchSnapshot,

    pub cashier: CashierSnapshot,
    pub customer: CustomerSnapshot,

    pub items: Vec<TransactionItemDocument>,

    pub total_qty: i32,

    pub summary: TransactionSummary,

    pub payment: TransactionPayment,

    pub status_history: Vec<StatusHistory>,

    pub created_at: DateTime,
    pub updated_at: DateTime,
}
import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  boolean,
  timestamp,
  pgEnum,
  primaryKey,
  index,
  check,
  jsonb,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// ============================================================================
// ENUMS
// ============================================================================
export const userRoleEnum = pgEnum("user_role", ["customer", "admin"]);
export const productCategoryEnum = pgEnum("product_category", [
  "mens_gamcha",
  "womens_dupatta",
  "scarves",
  "stoles",
  "lungi",
  "textile_fabrics",
  "handloom_products",
  "other_textiles",
  "scarves_dupattas",
  "gamchas",
  "dupattas",
]);
export const productStatusEnum = pgEnum("product_status", ["active", "inactive"]);
export const badgeColorEnum = pgEnum("badge_color_enum", [
  "red",
  "yellow",
  "orange",
  "gray",
  "green",
]);
export const enquiryTypeEnum = pgEnum("enquiry_type", [
  "b2b",
  "whatsapp_order",
  "general",
]);
export const enquiryStatusEnum = pgEnum("enquiry_status", [
  "new",
  "contacted",
  "closed",
]);
export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "pending_whatsapp",
  "paid",
  "cod",
  "failed",
  "refunded",
]);
export const paymentGatewayEnum = pgEnum("payment_gateway", [
  "razorpay",
  "cod",
  "whatsapp",
]);

// ============================================================================
// 1. USERS TABLE
// ============================================================================
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    email: varchar("email", { length: 191 }).unique(),
    phone: varchar("phone", { length: 20 }).notNull().unique(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    role: userRoleEnum("role").default("customer").notNull(),
    addressStreet: text("address_street"),
    addressCity: varchar("address_city", { length: 100 }),
    addressState: varchar("address_state", { length: 100 }),
    addressPincode: varchar("address_pincode", { length: 10 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    phoneIdx: index("idx_users_phone").on(table.phone),
    emailIdx: index("idx_users_email").on(table.email),
  })
);

// ============================================================================
// 2. PRODUCTS TABLE
// ============================================================================
export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sku: varchar("sku", { length: 50 }).unique(),
    title: varchar("title", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 255 }).notNull().unique(),
    description: text("description").notNull(),
    category: productCategoryEnum("category").notNull(),
    fabric: varchar("fabric", { length: 120 }).notNull(),
    mrp: numeric("mrp", { precision: 10, scale: 2 }).notNull(),
    sellingPrice: numeric("selling_price", { precision: 10, scale: 2 }).notNull(),
    status: productStatusEnum("status").default("active").notNull(),
    stockCount: integer("stock_count").default(10).notNull(),
    dimensions: varchar("dimensions", { length: 100 }),
    careInstructions: text("care_instructions"),
    weaveType: varchar("weave_type", { length: 120 }),
    originCluster: varchar("origin_cluster", { length: 150 }),
    moq: integer("moq").default(1),
    wholesaleTiersJson: jsonb("wholesale_tiers_json"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    categoryStatusIdx: index("idx_products_category_status").on(table.category, table.status),
    slugIdx: index("idx_products_slug").on(table.slug),
    priceIdx: index("idx_products_price").on(table.sellingPrice),
  })
);

// ============================================================================
// 3. PRODUCT IMAGES TABLE
// ============================================================================
export const productImages = pgTable(
  "product_images",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .references(() => products.id, { onDelete: "cascade" })
      .notNull(),
    imageUrl: text("image_url").notNull(),
    altText: varchar("alt_text", { length: 255 }),
    colorName: varchar("color_name", { length: 50 }),
    displayOrder: integer("display_order").default(0).notNull(),
    isPrimary: boolean("is_primary").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    productPrimaryIdx: index("idx_product_images_product_primary").on(table.productId, table.isPrimary),
    productColorIdx: index("idx_product_images_color").on(table.productId, table.colorName),
  })
);

// ============================================================================
// 4. PRODUCT COLORS TABLE
// ============================================================================
export const productColors = pgTable(
  "product_colors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .references(() => products.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 50 }).notNull(),
    hexCode: varchar("hex_code", { length: 10 }).notNull(),
    imageUrl: text("image_url"),
    inStock: boolean("in_stock").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    productColorsIdx: index("idx_product_colors_product").on(table.productId),
  })
);

// ============================================================================
// 5. PRODUCT TAGS TABLE (Configurable Corner Badges)
// ============================================================================
export const productTags = pgTable(
  "product_tags",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 50 }).notNull().unique(),
    slug: varchar("slug", { length: 50 }).notNull().unique(),
    badgeColor: badgeColorEnum("badge_color").default("red").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  }
);

// ============================================================================
// 6. PRODUCT TAG MAPPINGS TABLE
// ============================================================================
export const productTagMappings = pgTable(
  "product_tag_mappings",
  {
    productId: uuid("product_id")
      .references(() => products.id, { onDelete: "cascade" })
      .notNull(),
    tagId: uuid("tag_id")
      .references(() => productTags.id, { onDelete: "cascade" })
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.productId, table.tagId] }),
  })
);

// ============================================================================
// 7. PROMOTIONAL OFFERS TABLE (First-Load Popup)
// ============================================================================
export const offers = pgTable(
  "offers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 150 }).notNull(),
    description: text("description").notNull(),
    couponCode: varchar("coupon_code", { length: 50 }).notNull(),
    bannerImageUrl: text("banner_image_url"),
    isPopupActive: boolean("is_popup_active").default(false).notNull(),
    validFrom: timestamp("valid_from", { withTimezone: true }).defaultNow().notNull(),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    activeOffersIdx: index("idx_offers_active").on(table.isPopupActive),
  })
);

// ============================================================================
// 8. CARTS TABLE
// ============================================================================
export const carts = pgTable(
  "carts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    sessionId: varchar("session_id", { length: 100 }).unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sessionIdx: index("idx_carts_session").on(table.sessionId),
    userIdx: index("idx_carts_user").on(table.userId),
  })
);

// ============================================================================
// 9. CART ITEMS TABLE
// ============================================================================
export const cartItems = pgTable(
  "cart_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cartId: uuid("cart_id")
      .references(() => carts.id, { onDelete: "cascade" })
      .notNull(),
    productId: uuid("product_id")
      .references(() => products.id, { onDelete: "restrict" })
      .notNull(),
    colorId: uuid("color_id").references(() => productColors.id, {
      onDelete: "set null",
    }),
    quantity: integer("quantity").default(1).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    cartIdx: index("idx_cart_items_cart").on(table.cartId),
  })
);

// ============================================================================
// 10. ENQUIRIES TABLE (B2B Leads & WhatsApp Order Intent Logs)
// ============================================================================
export const enquiries = pgTable(
  "enquiries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    type: enquiryTypeEnum("type").default("b2b").notNull(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    businessName: varchar("business_name", { length: 150 }),
    gstin: varchar("gstin", { length: 20 }),
    phone: varchar("phone", { length: 20 }).notNull(),
    email: varchar("email", { length: 191 }),
    productId: uuid("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    itemsSummary: text("items_summary"), // JSON stringified snapshot
    estimatedVolume: varchar("estimated_volume", { length: 50 }),
    message: text("message").notNull(),
    status: enquiryStatusEnum("status").default("new").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    enquiryTypeStatusIdx: index("idx_enquiries_type_status").on(table.type, table.status),
  })
);

// ============================================================================
// DRIZZLE RELATIONS DEFINITION
// ============================================================================
export const productsRelations = relations(products, ({ many }) => ({
  images: many(productImages),
  colors: many(productColors),
  tagMappings: many(productTagMappings),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
}));

export const productColorsRelations = relations(productColors, ({ one }) => ({
  product: one(products, {
    fields: [productColors.productId],
    references: [products.id],
  }),
}));

export const productTagMappingsRelations = relations(productTagMappings, ({ one }) => ({
  product: one(products, {
    fields: [productTagMappings.productId],
    references: [products.id],
  }),
  tag: one(productTags, {
    fields: [productTagMappings.tagId],
    references: [productTags.id],
  }),
}));

export const productTagsRelations = relations(productTags, ({ many }) => ({
  tagMappings: many(productTagMappings),
}));

export const cartsRelations = relations(carts, ({ one, many }) => ({
  user: one(users, {
    fields: [carts.userId],
    references: [users.id],
  }),
  items: many(cartItems),
}));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, {
    fields: [cartItems.cartId],
    references: [carts.id],
  }),
  product: one(products, {
    fields: [cartItems.productId],
    references: [products.id],
  }),
  color: one(productColors, {
    fields: [cartItems.colorId],
    references: [productColors.id],
  }),
}));

// ============================================================================
// 11. ORDERS TABLE (Customer Orders with Items, Address & Bill Details)
// ============================================================================
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderNumber: varchar("order_number", { length: 50 }).notNull().unique(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    customerName: varchar("customer_name", { length: 120 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 20 }).notNull(),
    customerEmail: varchar("customer_email", { length: 191 }),
    buyerBusinessName: varchar("buyer_business_name", { length: 150 }),
    buyerGstin: varchar("buyer_gstin", { length: 20 }),
    shippingAddress: text("shipping_address").notNull(),
    shippingCity: varchar("shipping_city", { length: 100 }).notNull(),
    shippingState: varchar("shipping_state", { length: 100 }).default("India").notNull(),
    shippingPincode: varchar("shipping_pincode", { length: 10 }).notNull(),
    totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull(),
    mrpTotal: numeric("mrp_total", { precision: 10, scale: 2 }).notNull(),
    savingsTotal: numeric("savings_total", { precision: 10, scale: 2 }).default("0").notNull(),
    shippingFee: numeric("shipping_fee", { precision: 10, scale: 2 }).default("0").notNull(),
    couponCode: varchar("coupon_code", { length: 50 }),
    couponDiscount: numeric("coupon_discount", { precision: 10, scale: 2 }).default("0").notNull(),
    paymentGateway: paymentGatewayEnum("payment_gateway").default("cod").notNull(),
    razorpayOrderId: varchar("razorpay_order_id", { length: 100 }),
    razorpayPaymentId: varchar("razorpay_payment_id", { length: 100 }),
    razorpaySignature: varchar("razorpay_signature", { length: 255 }),
    trackingCourier: varchar("tracking_courier", { length: 100 }),
    trackingNumber: varchar("tracking_number", { length: 100 }),
    orderStatus: orderStatusEnum("order_status").default("pending").notNull(),
    paymentStatus: paymentStatusEnum("payment_status").default("pending").notNull(),
    itemsJson: jsonb("items_json").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orderNumberIdx: index("idx_orders_number").on(table.orderNumber),
    customerPhoneIdx: index("idx_orders_phone").on(table.customerPhone),
    orderStatusIdx: index("idx_orders_status").on(table.orderStatus),
  })
);

export const ordersRelations = relations(orders, ({ one }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
}));

// ============================================================================
// 12. USER SAVED ADDRESSES TABLE
// ============================================================================
export const userAddresses = pgTable(
  "user_addresses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    street: text("street").notNull(),
    landmark: varchar("landmark", { length: 150 }),
    city: varchar("city", { length: 100 }).notNull(),
    state: varchar("state", { length: 100 }).notNull(),
    pincode: varchar("pincode", { length: 10 }).notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    type: varchar("type", { length: 20 }).default("home").notNull(), // home, work, other
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userAddressIdx: index("idx_user_addresses_user").on(table.userId),
  })
);

export const userAddressesRelations = relations(userAddresses, ({ one }) => ({
  user: one(users, {
    fields: [userAddresses.userId],
    references: [users.id],
  }),
}));

// ============================================================================
// 13. WISHLISTS TABLE
// ============================================================================
export const wishlists = pgTable(
  "wishlists",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    productId: uuid("product_id")
      .references(() => products.id, { onDelete: "cascade" })
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userProductIdx: index("idx_wishlists_user_product").on(table.userId, table.productId),
  })
);

export const wishlistsRelations = relations(wishlists, ({ one }) => ({
  user: one(users, {
    fields: [wishlists.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [wishlists.productId],
    references: [products.id],
  }),
}));

// ============================================================================
// 14. COUPONS TABLE
// ============================================================================
export const coupons = pgTable(
  "coupons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 50 }).notNull().unique(),
    title: varchar("title", { length: 150 }).notNull(),
    description: text("description"),
    discountType: varchar("discount_type", { length: 20 }).default("percentage").notNull(), // percentage | flat
    discountValue: numeric("discount_value", { precision: 10, scale: 2 }).notNull(),
    minOrderAmount: numeric("min_order_amount", { precision: 10, scale: 2 }).default("0").notNull(),
    maxDiscountAmount: numeric("max_discount_amount", { precision: 10, scale: 2 }),
    usageLimit: integer("usage_limit"),
    usedCount: integer("used_count").default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    couponCodeIdx: index("idx_coupons_code").on(table.code),
  })
);

// ============================================================================
// 15. PRODUCT REVIEWS & RATINGS TABLE
// ============================================================================
export const productReviews = pgTable(
  "product_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .references(() => products.id, { onDelete: "cascade" })
      .notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    customerName: varchar("customer_name", { length: 120 }).notNull(),
    rating: integer("rating").notNull(), // 1 to 5
    title: varchar("title", { length: 150 }),
    comment: text("comment").notNull(),
    isVerifiedPurchase: boolean("is_verified_purchase").default(false).notNull(),
    isApproved: boolean("is_approved").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    productReviewIdx: index("idx_reviews_product").on(table.productId),
  })
);

export const productReviewsRelations = relations(productReviews, ({ one }) => ({
  product: one(products, {
    fields: [productReviews.productId],
    references: [products.id],
  }),
  user: one(users, {
    fields: [productReviews.userId],
    references: [users.id],
  }),
}));

// ============================================================================
// 16. B2B WHOLESALE QUOTATIONS TABLE
// ============================================================================
export const quotations = pgTable(
  "quotations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    quoteNumber: varchar("quote_number", { length: 60 }).notNull().unique(),
    enquiryId: varchar("enquiry_id", { length: 100 }),
    customerName: varchar("customer_name", { length: 120 }).notNull(),
    businessName: varchar("business_name", { length: 150 }),
    gstin: varchar("gstin", { length: 20 }),
    phone: varchar("phone", { length: 20 }).notNull(),
    email: varchar("email", { length: 191 }),
    shippingAddress: text("shipping_address"),
    shippingCity: varchar("shipping_city", { length: 100 }),
    shippingState: varchar("shipping_state", { length: 100 }),
    shippingPincode: varchar("shipping_pincode", { length: 10 }),
    itemsJson: jsonb("items_json").notNull(),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(),
    gstPercent: numeric("gst_percent", { precision: 5, scale: 2 }).default("5").notNull(),
    gstAmount: numeric("gst_amount", { precision: 12, scale: 2 }).notNull(),
    cgstAmount: numeric("cgst_amount", { precision: 12, scale: 2 }).default("0").notNull(),
    sgstAmount: numeric("sgst_amount", { precision: 12, scale: 2 }).default("0").notNull(),
    igstAmount: numeric("igst_amount", { precision: 12, scale: 2 }).default("0").notNull(),
    isInterState: boolean("is_inter_state").default(false).notNull(),
    shippingCost: numeric("shipping_cost", { precision: 10, scale: 2 }).default("0").notNull(),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
    validUntil: timestamp("valid_until", { withTimezone: true }).notNull(),
    terms: text("terms").notNull(),
    status: varchar("status", { length: 30 }).default("draft").notNull(),
    paymentStatus: varchar("payment_status", { length: 30 }).default("unpaid").notNull(),
    advancePaidAmount: numeric("advance_paid_amount", { precision: 12, scale: 2 }).default("0"),
    utrNumber: varchar("utr_number", { length: 100 }),
    buyerRemarks: text("buyer_remarks"),
    convertedOrderId: varchar("converted_order_id", { length: 100 }),
    convertedOrderNumber: varchar("converted_order_number", { length: 60 }),
    adminNotes: text("admin_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    quoteNumberIdx: index("idx_quotations_number").on(table.quoteNumber),
    quoteStatusIdx: index("idx_quotations_status").on(table.status),
  })
);

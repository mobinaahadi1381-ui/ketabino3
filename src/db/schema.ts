import {
  pgTable,
  pgEnum,
  serial,
  integer,
  text,
  timestamp,
  boolean,
  numeric,
  uuid,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------
export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended"]);
export const copyStatusEnum = pgEnum("copy_status", [
  "available",
  "borrowed",
  "reserved",
  "lost",
  "damaged",
  "maintenance",
]);
export const loanStatusEnum = pgEnum("loan_status", ["active", "returned", "overdue"]);
export const reservationStatusEnum = pgEnum("reservation_status", [
  "waiting",
  "ready",
  "fulfilled",
  "canceled",
]);
export const fineStatusEnum = pgEnum("fine_status", ["unpaid", "paid", "waived"]);
export const paymentStatusEnum = pgEnum("payment_status", ["success", "failed"]);
export const notifTypeEnum = pgEnum("notif_type", [
  "welcome",
  "loan",
  "return",
  "due_soon",
  "overdue",
  "reservation",
  "book_available",
  "recommendation",
  "fine",
  "payment",
  "account",
]);
export const historyTypeEnum = pgEnum("history_type", [
  "view",
  "search",
  "borrow",
  "return",
  "favorite",
]);

// ---------------------------------------------------------------------------
// Users / Profiles / Settings
// ---------------------------------------------------------------------------
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").notNull().default("user"),
    status: userStatusEnum("status").notNull().default("active"),
    resetCode: text("reset_code"),
    resetCodeExpires: timestamp("reset_code_expires"),
    lastLoginAt: timestamp("last_login_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("users_email_idx").on(t.email)]
);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone"),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  theme: text("theme").notNull().default("system"),
  notifyDueSoon: boolean("notify_due_soon").notNull().default(true),
  notifyOverdue: boolean("notify_overdue").notNull().default(true),
  notifyReservation: boolean("notify_reservation").notNull().default(true),
  notifyBookAvailable: boolean("notify_book_available").notNull().default(true),
  notifyRecommendations: boolean("notify_recommendations").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------
export const genres = pgTable("genres", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull(),
  color: text("color").notNull(),
});

export const authors = pgTable("authors", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  bio: text("bio"),
});

export const publishers = pgTable("publishers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const books = pgTable(
  "books",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    authorId: integer("author_id")
      .notNull()
      .references(() => authors.id, { onDelete: "restrict" }),
    translator: text("translator"),
    publisherId: integer("publisher_id")
      .notNull()
      .references(() => publishers.id, { onDelete: "restrict" }),
    isbn: text("isbn").notNull(),
    genreId: integer("genre_id")
      .notNull()
      .references(() => genres.id, { onDelete: "restrict" }),
    pubYear: integer("pub_year").notNull(),
    pages: integer("pages").notNull(),
    language: text("language").notNull().default("فارسی"),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    rating: numeric("rating", { precision: 3, scale: 2 }).notNull().default("0"),
    ratingCount: integer("rating_count").notNull().default(0),
    coverUrl: text("cover_url").notNull(),
    coverSource: text("cover_source").notNull().default("local"),
    totalCopies: integer("total_copies").notNull().default(0),
    availableCopies: integer("available_copies").notNull().default(0),
    borrowedCopies: integer("borrowed_copies").notNull().default(0),
    lostCopies: integer("lost_copies").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("books_title_idx").on(t.title),
    index("books_genre_idx").on(t.genreId),
    index("books_author_idx").on(t.authorId),
  ]
);

export const bookCopies = pgTable(
  "book_copies",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    status: copyStatusEnum("status").notNull().default("available"),
    condition: text("condition").notNull().default("نو"),
    location: text("location").notNull().default("قفسه اصلی"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("copies_book_idx").on(t.bookId)]
);

// ---------------------------------------------------------------------------
// Circulation
// ---------------------------------------------------------------------------
export const loans = pgTable(
  "loans",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    copyId: integer("copy_id")
      .notNull()
      .references(() => bookCopies.id, { onDelete: "restrict" }),
    status: loanStatusEnum("status").notNull().default("active"),
    borrowedAt: timestamp("borrowed_at").notNull().defaultNow(),
    dueAt: timestamp("due_at").notNull(),
    returnedAt: timestamp("returned_at"),
    renewals: integer("renewals").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("loans_user_idx").on(t.userId),
    index("loans_book_idx").on(t.bookId),
    index("loans_copy_idx").on(t.copyId),
  ]
);

export const reservations = pgTable(
  "reservations",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    status: reservationStatusEnum("status").notNull().default("waiting"),
    reservedAt: timestamp("reserved_at").notNull().defaultNow(),
    readyAt: timestamp("ready_at"),
    fulfilledAt: timestamp("fulfilled_at"),
    canceledAt: timestamp("canceled_at"),
  },
  (t) => [index("reservations_user_idx").on(t.userId), index("reservations_book_idx").on(t.bookId)]
);

export const favorites = pgTable(
  "favorites",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("favorites_user_book_idx").on(t.userId, t.bookId)]
);

export const reviews = pgTable(
  "reviews",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("reviews_user_book_idx").on(t.userId, t.bookId)]
);

// ---------------------------------------------------------------------------
// Fines & Payments
// ---------------------------------------------------------------------------
export const fines = pgTable(
  "fines",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    loanId: integer("loan_id")
      .notNull()
      .references(() => loans.id, { onDelete: "cascade" }),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    amount: integer("amount").notNull(),
    lateDays: integer("late_days").notNull(),
    status: fineStatusEnum("status").notNull().default("unpaid"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    paidAt: timestamp("paid_at"),
    waivedAt: timestamp("waived_at"),
  },
  (t) => [index("fines_user_idx").on(t.userId)]
);

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  fineId: integer("fine_id")
    .notNull()
    .references(() => fines.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  method: text("method").notNull().default("درگاه آزمایشی"),
  refCode: text("ref_code").notNull(),
  status: paymentStatusEnum("status").notNull().default("success"),
  paidAt: timestamp("paid_at").notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Activity / Notifications / Assistant
// ---------------------------------------------------------------------------
export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: notifTypeEnum("type").notNull().default("account"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId)]
);

export const readingHistory = pgTable(
  "reading_history",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
    type: historyTypeEnum("type").notNull(),
    detail: text("detail"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("history_user_idx").on(t.userId)]
);

export const searchHistory = pgTable(
  "search_history",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    query: text("query").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("search_history_user_idx").on(t.userId)]
);

export const recommendations = pgTable(
  "recommendations",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookId: integer("book_id")
      .notNull()
      .references(() => books.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    score: numeric("score", { precision: 6, scale: 2 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("recommendations_user_idx").on(t.userId)]
);

export const assistantConversations = pgTable("assistant_conversations", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull().default("گفت‌وگوی جدید"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const assistantMessages = pgTable(
  "assistant_messages",
  {
    id: serial("id").primaryKey(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => assistantConversations.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    bookIds: jsonb("book_ids"),
    actions: jsonb("actions"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("assistant_conv_idx").on(t.conversationId)]
);

// ---------------------------------------------------------------------------
// System settings
// ---------------------------------------------------------------------------
export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  label: text("label"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Relations
// ---------------------------------------------------------------------------
export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(profiles, { fields: [users.id], references: [profiles.userId] }),
  settings: one(userSettings, { fields: [users.id], references: [userSettings.userId] }),
  loans: many(loans),
  reservations: many(reservations),
  favorites: many(favorites),
  reviews: many(reviews),
  fines: many(fines),
  notifications: many(notifications),
}));

export const booksRelations = relations(books, ({ one, many }) => ({
  author: one(authors, { fields: [books.authorId], references: [authors.id] }),
  genre: one(genres, { fields: [books.genreId], references: [genres.id] }),
  publisher: one(publishers, { fields: [books.publisherId], references: [publishers.id] }),
  copies: many(bookCopies),
  loans: many(loans),
  reservations: many(reservations),
  favorites: many(favorites),
  reviews: many(reviews),
}));

export const bookCopiesRelations = relations(bookCopies, ({ one, many }) => ({
  book: one(books, { fields: [bookCopies.bookId], references: [books.id] }),
  loans: many(loans),
}));

export const loansRelations = relations(loans, ({ one }) => ({
  user: one(users, { fields: [loans.userId], references: [users.id] }),
  book: one(books, { fields: [loans.bookId], references: [books.id] }),
  copy: one(bookCopies, { fields: [loans.copyId], references: [bookCopies.id] }),
}));

export const reservationsRelations = relations(reservations, ({ one }) => ({
  user: one(users, { fields: [reservations.userId], references: [users.id] }),
  book: one(books, { fields: [reservations.bookId], references: [books.id] }),
}));

export const favoritesRelations = relations(favorites, ({ one }) => ({
  user: one(users, { fields: [favorites.userId], references: [users.id] }),
  book: one(books, { fields: [favorites.bookId], references: [books.id] }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  user: one(users, { fields: [reviews.userId], references: [users.id] }),
  book: one(books, { fields: [reviews.bookId], references: [books.id] }),
}));

export const finesRelations = relations(fines, ({ one }) => ({
  user: one(users, { fields: [fines.userId], references: [users.id] }),
  loan: one(loans, { fields: [fines.loanId], references: [loans.id] }),
  book: one(books, { fields: [fines.bookId], references: [books.id] }),
}));

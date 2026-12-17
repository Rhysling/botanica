// Initial schema, carried over from the .NET back end's SQLite database with these changes:
//   * COLLATE NOCASE on columns SQL Server compared case-insensitively (emails, names, slugs, flags).
//   * Unique indexes on Users.Email and Plants.Slug.
//   * Plants uses AUTOINCREMENT so a deleted plant's id (and its picture filenames) is never reused.
//   * Users.PasswordHash (admins only), plus Sessions and PasswordResets tables.
//   * Views fixed for SQLite (|| concatenation, availability text ported from fnPricesAvailable_ByPlant).
//
// Timestamps are TEXT 'YYYY-MM-DD HH:MM:SS' in Pacific time, matching existing data (see time.ts).
// Booleans are INTEGER 0/1.

export default /* sql */ `
CREATE TABLE Calendar (
	ItemId        INTEGER PRIMARY KEY,
	BeginDate     TEXT NOT NULL,
	EndDate       TEXT,
	EventTime     TEXT,
	Title         TEXT NOT NULL,
	Location      TEXT,
	Description   TEXT,
	IsSpecial     INTEGER NOT NULL DEFAULT 0,
	BeginDateStr  TEXT,
	EndDateStr    TEXT
);

CREATE TABLE Plants (
	PlantId          INTEGER PRIMARY KEY AUTOINCREMENT,
	Genus            TEXT NOT NULL COLLATE NOCASE,
	Species          TEXT NOT NULL COLLATE NOCASE,
	Family           TEXT COLLATE NOCASE,
	Description      TEXT,
	Notes            TEXT,
	PlantSize        TEXT,
	PlantType        TEXT,
	PlantZone        TEXT,
	PictureLocation  TEXT,
	IsNwNative       INTEGER NOT NULL DEFAULT 0,
	Pics             TEXT NOT NULL DEFAULT '[]',
	IsListed         INTEGER NOT NULL DEFAULT 0,
	IsFeatured       INTEGER NOT NULL DEFAULT 0,
	Slug             TEXT NOT NULL COLLATE NOCASE,
	LastUpdate       TEXT NOT NULL,
	Flag             TEXT COLLATE NOCASE,
	IsDeleted        INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IX_Plants_Slug ON Plants (Slug);
CREATE INDEX IX_Plants_Listed ON Plants (IsListed, IsDeleted);
CREATE INDEX IX_Plants_Flag ON Plants (Flag) WHERE Flag IS NOT NULL;

CREATE TABLE PotSizes (
	Id              INTEGER PRIMARY KEY,
	PotDescription  TEXT NOT NULL,
	PotShorthand    TEXT NOT NULL,
	SortOrder       INTEGER NOT NULL
);

CREATE TABLE PlantPrices (
	PlantId      INTEGER NOT NULL,
	PotSizeId    INTEGER NOT NULL,
	Price        REAL NOT NULL,
	IsAvailable  INTEGER NOT NULL DEFAULT 0,
	PRIMARY KEY (PlantId, PotSizeId)
);

CREATE TABLE Links (
	LinkId       INTEGER PRIMARY KEY,
	Title        TEXT NOT NULL,
	Description  TEXT NOT NULL,
	Url          TEXT NOT NULL,
	SortOrder    INTEGER NOT NULL,
	IsDeleted    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE Users (
	UserId         INTEGER PRIMARY KEY,
	Email          TEXT NOT NULL COLLATE NOCASE,
	FullName       TEXT,
	IsAdmin        INTEGER NOT NULL DEFAULT 0,
	CreatedDate    TEXT NOT NULL,
	LastLoginDate  TEXT NOT NULL,
	LoginCount     INTEGER NOT NULL,
	PasswordHash   TEXT
);
CREATE UNIQUE INDEX IX_Users_Email ON Users (Email);

CREATE TABLE WishLists (
	WlId            INTEGER PRIMARY KEY,
	UserId          INTEGER NOT NULL,
	CreatedDate     TEXT NOT NULL,
	LastUpdateDate  TEXT NOT NULL,
	EmailedDate     TEXT,
	IsClosed        INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IX_WishLists_UserId ON WishLists (UserId);

CREATE TABLE WishListItems (
	WlId       INTEGER NOT NULL,
	PlantId    INTEGER NOT NULL,
	PotSizeId  INTEGER NOT NULL,
	Price      REAL NOT NULL,
	Qty        INTEGER NOT NULL,
	PRIMARY KEY (WlId, PlantId, PotSizeId)
);

-- Kept from the old database. Not used by the app at present.
CREATE TABLE Keys (
	KeyName   TEXT PRIMARY KEY,
	KeyValue  TEXT
);

CREATE TABLE PlantStatusEnum (
	Id           INTEGER PRIMARY KEY,
	Name         TEXT NOT NULL,
	Description  TEXT
);

CREATE TABLE ResourceIcons (
	FileType   TEXT PRIMARY KEY,
	IconGroup  INTEGER NOT NULL
);

CREATE TABLE ResourceItems (
	ItemId              INTEGER PRIMARY KEY,
	KeyString           TEXT,
	Description         TEXT,
	FileName            TEXT,
	FileType            TEXT,
	FileData            BLOB,
	FileDataByteLength  INTEGER,
	FileSize            TEXT,
	IconGroup           INTEGER,
	LastUpdate          TEXT,
	UpdatedBy           INTEGER,
	IsDeleted           INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE Subscribers (
	ItemId        INTEGER PRIMARY KEY,
	FirstName     TEXT,
	LastName      TEXT,
	ExtraName     TEXT,
	Email         TEXT COLLATE NOCASE,
	Address1      TEXT,
	Address2      TEXT,
	City          TEXT,
	State         TEXT,
	ZipCode       TEXT,
	SendNotices   INTEGER NOT NULL DEFAULT 0,
	MailCalendar  INTEGER NOT NULL DEFAULT 0,
	IsDeleted     INTEGER NOT NULL DEFAULT 0,
	Notes         TEXT,
	AddedDate     TEXT,
	LastUpdate    TEXT
);

-- New: sign-in sessions. Id is the SHA-256 hex of the cookie token; the token itself is never stored.
CREATE TABLE Sessions (
	Id         TEXT PRIMARY KEY,
	UserId     INTEGER NOT NULL,
	CreatedAt  TEXT NOT NULL,
	ExpiresAt  TEXT NOT NULL
);
CREATE INDEX IX_Sessions_UserId ON Sessions (UserId);

-- New: admin password set/reset links. TokenHash is the SHA-256 hex of the emailed token.
CREATE TABLE PasswordResets (
	TokenHash  TEXT PRIMARY KEY,
	UserId     INTEGER NOT NULL,
	CreatedAt  TEXT NOT NULL,
	ExpiresAt  TEXT NOT NULL,
	UsedAt     TEXT
);

-- Views ---------------------------------------------------------------------

CREATE VIEW vwFlagSummary AS
SELECT
	Flag,
	COUNT(PlantId) AS PlantCount,
	MAX(LastUpdate) AS LastUpdate
FROM Plants
WHERE (Flag IS NOT NULL) AND (IsDeleted = 0)
GROUP BY Flag;

CREATE VIEW vwUserDetails AS
SELECT
	u.UserId,
	u.Email,
	u.FullName,
	u.IsAdmin,
	u.CreatedDate,
	u.LastLoginDate,
	u.LoginCount,
	coalesce(w.CountAll, 0) AS CountAll,
	coalesce(w.CountPending, 0) AS CountPending,
	coalesce(w.CountClosed, 0) AS CountClosed
FROM Users u
LEFT OUTER JOIN (
	SELECT
		UserId,
		count(*) AS CountAll,
		sum(CASE WHEN EmailedDate IS NULL THEN 1 ELSE 0 END) AS CountPending,
		sum(CASE WHEN IsClosed = 1 THEN 1 ELSE 0 END) AS CountClosed
	FROM WishLists
	GROUP BY UserId
) w ON (u.UserId = w.UserId);

-- Price list text, e.g. '4"-$4.00 / 6" sq-$5.00', in pot-size order. '' when none.
-- Replaces the SQL Server function fnPricesAvailable_ByPlant.
CREATE VIEW vwPlantPriceText AS
SELECT
	p.PlantId,
	coalesce((
		SELECT group_concat(x, ' / ') FROM (
			SELECT ps.PotShorthand || '-$' || printf('%.2f', pp.Price) AS x
			FROM PlantPrices pp
			INNER JOIN PotSizes ps ON (pp.PotSizeId = ps.Id)
			WHERE (pp.PlantId = p.PlantId) AND (pp.IsAvailable = 1)
			ORDER BY ps.SortOrder
		)
	), '') AS Available,
	coalesce((
		SELECT group_concat(x, ' / ') FROM (
			SELECT ps.PotShorthand || '-$' || printf('%.2f', pp.Price) AS x
			FROM PlantPrices pp
			INNER JOIN PotSizes ps ON (pp.PotSizeId = ps.Id)
			WHERE (pp.PlantId = p.PlantId) AND (pp.IsAvailable = 0)
			ORDER BY ps.SortOrder
		)
	), '') AS NotAvailable
FROM Plants p;

CREATE VIEW vwListedPlants AS
SELECT
	p.PlantId,
	p.Genus,
	p.Species,
	p.Family,
	trim(coalesce(p.Description, '')) AS Description,
	p.PlantSize,
	p.PlantType,
	p.PlantZone,
	p.PictureLocation,
	p.IsNwNative,
	p.Pics,
	p.IsFeatured,
	p.Slug,
	t.Available AS Availability
FROM Plants p
INNER JOIN vwPlantPriceText t ON (p.PlantId = t.PlantId)
WHERE (p.IsListed = 1) AND (p.IsDeleted = 0);

CREATE VIEW vwPlantPriceSummary AS
SELECT
	p.PlantId,
	p.Genus,
	p.Species,
	t.Available,
	t.NotAvailable
FROM Plants p
INNER JOIN vwPlantPriceText t ON (p.PlantId = t.PlantId)
WHERE p.IsDeleted = 0;

CREATE VIEW vwPlantsAvailable AS
SELECT
	p.PlantId,
	p.Genus || ' ' || p.Species AS PlantName,
	p.Slug,
	ps.Id AS PotSizeId,
	ps.PotDescription,
	ps.PotShorthand,
	ps.SortOrder,
	pp.Price
FROM Plants p
INNER JOIN PlantPrices pp ON (p.PlantId = pp.PlantId)
INNER JOIN PotSizes ps ON (pp.PotSizeId = ps.Id)
WHERE (pp.IsAvailable = 1) AND (p.IsListed = 1) AND (p.IsDeleted = 0);

CREATE VIEW vwWishListFlat AS
SELECT
	w.UserId,
	w.CreatedDate,
	w.LastUpdateDate,
	w.EmailedDate,
	w.IsClosed,
	wi.WlId,
	wi.PlantId,
	p.Genus || ' ' || p.Species AS PlantName,
	wi.PotSizeId,
	ps.PotDescription,
	ps.SortOrder,
	wi.Price,
	wi.Qty,
	pp.Price AS CurrentPrice,
	pp.IsAvailable AS IsCurrentlyAvailable
FROM WishLists w
INNER JOIN WishListItems wi ON (w.WlId = wi.WlId)
INNER JOIN PotSizes ps ON (wi.PotSizeId = ps.Id)
INNER JOIN Plants p ON (wi.PlantId = p.PlantId)
LEFT OUTER JOIN PlantPrices pp ON ((wi.PlantId = pp.PlantId) AND (wi.PotSizeId = pp.PotSizeId))
WHERE (p.IsDeleted = 0);

CREATE VIEW vwShoppingListSummary AS
SELECT
	w.WlId,
	w.UserId,
	w.CreatedDate,
	w.LastUpdateDate,
	w.EmailedDate,
	w.IsClosed,
	u.FullName AS UserFullName,
	u.Email,
	sum(wi.Qty) AS TotalCount,
	sum(wi.Qty * wi.Price) AS TotalPretax
FROM WishLists w
INNER JOIN WishListItems wi ON (w.WlId = wi.WlId)
INNER JOIN Users u ON (w.UserId = u.UserId)
GROUP BY w.WlId;

CREATE VIEW vwShoppingListItems AS
SELECT
	wi.WlId,
	wi.PlantId,
	p.Genus || ' ' || p.Species AS PlantName,
	wi.PotSizeId,
	ps.PotDescription,
	ps.SortOrder,
	wi.Qty,
	wi.Price,
	pp.Price AS CurrentPrice,
	pp.IsAvailable AS IsCurrentlyAvailable
FROM WishListItems wi
INNER JOIN PotSizes ps ON (wi.PotSizeId = ps.Id)
INNER JOIN Plants p ON (wi.PlantId = p.PlantId)
LEFT OUTER JOIN PlantPrices pp ON ((wi.PlantId = pp.PlantId) AND (wi.PotSizeId = pp.PotSizeId))
WHERE (p.IsDeleted = 0);
`;

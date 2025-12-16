// =======================================================
//                 IMPORT REQUIRED MODULES
// =======================================================
const express = require("express");
const sql = require("mssql");
const cors = require("cors");
const path = require("path");

// =======================================================
//                     CREATE SERVER
// =======================================================
const app = express();
const port = 2000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));
/* =======================================================
   DATABASE CONFIG (SINGLE DB ONLY)
======================================================= */
const dbDealerConfig = {
  user: "sa",
  password: "vision@123",
  server: "103.174.102.135",
  database: "DB_Tally",
  options: {
    encrypt: false,
    trustServerCertificate: true
  }
};

let pool;

/* =======================================================
   INITIALIZE DATABASE
======================================================= */
async function initDB() {
  try {
    pool = await new sql.ConnectionPool(dbDealerConfig).connect();
    console.log("✅ Connected to DB_Tally");
  } catch (err) {
    console.error("❌ DB Connection Failed:", err.message);
    process.exit(1);
  }
}
initDB();

/* =======================================================
   DEALER LOGIN (FROM USERS TABLE)
   ONLY USERTYPE = 'D'
======================================================= */
app.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const qry = `
      SELECT 
        UserId,
        Username,
        UserType
      FROM users
      WHERE Username = @u 
        AND Pwd = @p
        AND UserType = 'D'
    `;

    const R = await pool.request()
      .input("u", sql.VarChar, username)
      .input("p", sql.VarChar, password)
      .query(qry);

    if (R.recordset.length === 0) {
      return res.status(401).json({ message: "Invalid Dealer Login" });
    }

    const dealer = R.recordset[0];

    return res.json({
      isLoggedIn: true,
      user: {
        dealerId: dealer.DealerId,
        dealerName: dealer.DealerName,
        username: dealer.Username,
        userType: dealer.UserType
      }
    });

  } catch (err) {
    console.error("❌ Login Error:", err.message);
    res.status(500).json({ message: "Server Error" });
  }
});

/* =======================================================
   FETCH DEALER CUSTOMERS (FROM CUSTOMER TABLE)
======================================================= */
app.get("/dealer-users", async (req, res) => {
  try {
    const dealerId = parseInt(req.query.dealerId);

    const qry = `
  SELECT
    CustomerCode AS Company,
    Contact,
    Email,
    Phone,
    LastUpdate AS RenewalDate,

    'Active' AS IsActive,

    CAST(
      DATEDIFF(DAY, GETDATE(), DATEADD(YEAR, 1, LastUpdate))
      AS VARCHAR(10)
    ) + ' Days' AS DaysUntilRenewal

  FROM Customer
  WHERE DealerId = @d
  ORDER BY LastUpdate DESC
`;

    const R = await pool.request()
      .input("d", sql.Int, dealerId)
      .query(qry);

    res.json(R.recordset);

  } catch (err) {
    console.error("❌ Dealer Users Error:", err.message);
    res.status(500).json({ message: "Error fetching dealer users" });
  }
});


// =======================================================
//            📌 DEALER PAGE (DB_Tally SERVER PART)
// =======================================================
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Test DB_Tally
app.get("/test", async (req, res) => {
  try {
    const data = await poolDealer.request().query("SELECT TOP 5 * FROM tbl_bank");
    res.json(data.recordset);
  } catch (err) {
    res.status(500).send("DB_Tally Query Error");
  }
});

// Register Dealer Customer
app.post("/register", async (req, res) => {
  try {
    const { companyName, tallySerial, email, mobile } = req.body;
    const pwd = "demo@123";

    const qry = `
      INSERT INTO Customer_Registration (UserName, Pwd, TallySno, Email, Phone)
      VALUES (@u,@p,@t,@e,@m)
    `;

    await poolDealer.request()
      .input("u", sql.VarChar, companyName)
      .input("p", sql.VarChar, pwd)
      .input("t", sql.VarChar, tallySerial)
      .input("e", sql.VarChar, email)
      .input("m", sql.VarChar, mobile)
      .query(qry);

    res.json({ success: true, message: "Registration Successful" });

  } catch (err) {
    res.json({ success: false, message: "Registration Failed" });
  }
});

// Dealer Login (DB_Tally)
app.post("/dealer-login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const result = await poolDealer.request()
      .input("username", sql.VarChar, username)
      .input("password", sql.VarChar, password)
      .query("SELECT * FROM users WHERE UserName=@username AND Pwd=@password");

    if (result.recordset.length > 0) {
      return res.json({
        success: true,
        message: "Login successful",
        redirect: "https://localhost:44333/firstpage.aspx"
      });
    }

    res.json({ success: false, message: "Invalid Credentials" });

  } catch (err) {
    res.json({ success: false, message: "Server Error" });
  }
});

// =======================================================
//                 START SERVER
// =======================================================
initDB().then(() => {
  app.listen(port, () => {
    console.log(`🚀 Dealer server running at http://localhost:${port}`);
  });
});

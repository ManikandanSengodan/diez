const express = require('express');
const bodyParser = require('body-parser');
const app = express();
const mainApp = express();
const session = require('express-session');
const saml2 = require("saml2-js");
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
var axios = require('axios');
var FormData = require('form-data');
const cors = require('cors');
const httpntlm = require('httpntlm');
const util = require('util');
const compression = require('compression');
const jwt = require('jsonwebtoken');
var Crypto = require('crypto');
var CryptoJS = require('crypto-js');
app.use(compression());
app.disable('x-powered-by');
const SSO_SESSION_TIMEOUT = 5 * 60 * 1000

const { SecretClient } = require('@azure/keyvault-secrets');
const { DefaultAzureCredential } = require('@azure/identity');

const vaultUrl = `https://aml-stg-secret.vault.azure.net/`;
let CRMPORTALUSERNAME = "";
let PORTALPASSWORD = "";
let SECRETKEY = "";
let SECRETIV = "";
let SECRETKEYFORGUID = "";
let SECRETKEYFORGUID_BUF = "";
let secret_key;
let _key;
let _iv;
var encryptionMethod = 'des-ede-cbc';
let configObj = null
async function getSecret(vaultUrl, secretName) {
    const credential = new DefaultAzureCredential();

    const client = new SecretClient(vaultUrl, credential);

    try {
        const secret = await client.getSecret(secretName);
        return secret?.value
    } catch (err) {
        console.error('Error retrieving secret:', err.message);
    }
}
async function loadCredentials(vaultUrl) {
    try {
        SECRETKEY = await getSecret(vaultUrl, 'SECRETKEY');
        SECRETIV = await getSecret(vaultUrl, 'SECRETIV');
        SECRETKEYFORGUID = await getSecret(vaultUrl, 'SECRETKEYFORGUID');
        CRMPORTALUSERNAME = await getSecret(vaultUrl, 'CRMPORTALUSERNAME');
        PORTALPASSWORD = await getSecret(vaultUrl, 'CRMPORTALPASSWORD');
    } catch (err) {
        console.error('Failed to retrieve credentials:', err.message);
        throw err;
    }
}

const configObjPromise = (async () => {
    await loadCredentials(vaultUrl);
    SECRETKEYFORGUID_BUF = Buffer.from(SECRETKEYFORGUID, 'utf-8');
    _key = CryptoJS.enc.Utf8.parse(SECRETKEY);
    _iv = CryptoJS.enc.Utf8.parse(SECRETIV);

    const decryptedPassword = decrypt_value(PORTALPASSWORD);

    return {
        username: getBeforeAtOrFull(CRMPORTALUSERNAME),
        password: decryptedPassword,
    };
})();

configObjPromise.then(config => {
    configObj = config;
}).catch(err => {
    console.error('Failed to load global config:', err);
});

function useGlobalConfig() {
    if (!configObj) {
        console.warn('globalConfig not loaded yet');
        return;
    }

}
function getBeforeAtOrFull(str) {
    if (!str) return ''; // or null if you prefer

    const atIndex = str.indexOf('@');
    if (atIndex === -1) {
        // '@' not found, return full string
        return str;
    }

    return str.substring(0, atIndex);
}
/* Password protect login
const USERNAME = "admin";
const PASSWORD = "1234";
function basicAuth(req, res, next) {

 const authHeader = req.headers["authorization"];
 if (!authHeader) {
   res.setHeader("WWW-Authenticate", "Basic");
   return res.status(401).send("Authentication required");
 }
 const base64Credentials = authHeader.split(" ")[1];
 const credentials = Buffer.from(base64Credentials, "base64").toString();
 const [username, password] = credentials.split(":");
 if (username === USERNAME && password === PASSWORD) {
   next();
 } else {
   res.setHeader("WWW-Authenticate", "Basic");
   res.status(401).send("Invalid credentials");
 }
} 
mainApp.use((req, res, next) => {
 if (req.path.startsWith('/api')) return next();
 return basicAuth(req, res, next);
});
---------------*/

/*crypto implementation*/


// var encryptionMethod = 'des-ede-cbc';

// var secret_key = Buffer.from('abcdefghijklmnop', 'utf-8');
// var secret_key_angular = 'securitycheckMOECheckMOEIfSecure';
// var secret_iv_angular = 'securityIVchkMOE';

// var secret_key = Buffer.from('X9ZP0ORTAL7BQ6JRE', 'utf-8');
// var secret_key_angular = 'DIEZ9xL2pQ8mK5vW4zRt7uY1eN6jH3bA';
// var secret_iv_angular = '3WPORTAL6K9VFD1NC';
// var _key = CryptoJS.enc.Utf8.parse(secret_key_angular);
// var _iv = CryptoJS.enc.Utf8.parse(secret_iv_angular);

function encrypt_value(originalValue) {
    try {
        let encrypted = CryptoJS.AES.encrypt(
            JSON.stringify(originalValue), _key, {
            keySize: 16,
            // iv: _iv,
            mode: CryptoJS.mode.ECB,
            padding: CryptoJS.pad.Pkcs7
        });
        let encryptedValue = encrypted.toString();
        return encryptedValue;
    }
    catch (err) {
        console.error('Encryption error:', err);
        throw err;
    }
}

function decrypt_value(encryptedValue) {
    let decrypted = CryptoJS.AES.decrypt(
        encryptedValue, _key, {
        keySize: 16,
        // iv: _iv,
        mode: CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7
    }).toString(CryptoJS.enc.Utf8);
    try {
        return JSON.parse(decrypted);
    } catch {
        return decrypted;
    }
}

function decrypt_guid(encryptedguid, encryptediv) {
    let encryptedguidFinal = encryptedguid?.replaceAll(' ', '+');
    console.log('encryptedguidFinal: ', encryptedguidFinal);
    console.log(encryptediv);
    if (encryptedguidFinal != undefined) {
        let encryptedivFinal = encryptediv?.replaceAll(' ', '+');
        var secret_iv = Buffer.from(encryptedivFinal, 'base64');
        var encryptedguid = Buffer.from(encryptedguidFinal, 'base64');
        var decryptor = Crypto.createDecipheriv(encryptionMethod, SECRETKEYFORGUID_BUF, SECRETIV);
        var finalData = decryptor.update(encryptedguidFinal, 'base64', 'utf8') + decryptor.final('utf8');
    }
    return finalData;
}

function decrypt_otp_guid(encryptedguid) {
    let encryptedguidFinal = encryptedguid?.replaceAll(' ', '+');
    console.log('encryptedguidFinal: ', encryptedguidFinal);
    if (encryptedguidFinal != undefined) {
        var encryptedguid = Buffer.from(encryptedguidFinal, 'base64');
        const iv = encryptedguid.subarray(0, 16);
        const encryptedData = encryptedguid.subarray(16);
        
        var decryptor = Crypto.createDecipheriv(encryptionMethod, SECRETKEYFORGUID_BUF, iv);
        var finalData = decryptor.update(encryptedguidFinal, 'base64', 'utf8') + decryptor.final('utf8');
    }
    return finalData;
}

/*end of crypto*/


// Session setup
app.use(session({
    secret: '709e013f80c9c15f54b4d326695cbcb82d0b604be7b69b4f3553d094009fcac4',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: true, // true if HTTPS
        maxAge: SSO_SESSION_TIMEOUT
    }
}));
const Port = process.env.PORT || 8080;


const ALLOWED_ORIGINS = [
    'https://uat.amlrequirement.diez.ae',
    'https://amlrequirement.diez.ae',
    'https://dieza--diezaqa.sandbox.my.site.com',
    'https://dafz--devepay.sandbox.my.site.com',
];  

const corsOptions = {
    origin: function (origin, callback) {
        if (!origin) return callback(null, true);
        if (ALLOWED_ORIGINS.includes(origin)) {
            callback(null, true);
        } else {
            callback(null, false);
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
};


app.use(cors(corsOptions));

mainApp.use(cors(corsOptions));
mainApp.options('*', cors(corsOptions));

mainApp.disable('x-powered-by');



process.env["node-options"] = "--openssl-legacy-provider";

const baseUrl = 'http://vm-az-stg-aml01:5555/CRMDEV/api/data/';

// const configObj = {
//     username: decrypt_value(username),
//     password: decrypt_value(password),
//     domain: 'DIEZ',
//     workstation: '',
// }

let httpntlmPatchAsync = util.promisify(httpntlm.patch.bind(httpntlm));
let httpntlmPostAsync = util.promisify(httpntlm.post.bind(httpntlm));

const headersOdataEmail = {
    "Content-Type": "application/json",
    "Prefer": "return=representation"
}

const headersOdata = {
    "Accept": "application/json;odata=verbose",
    "content-type": "application/json;odata=verbose;"
}

const headers = {
    "Accept": "application/json",
    "content-type": "application/json"
}

const headersPost = {
    "Accept": "application/json",
    "content-type": "application/json",
    'Odata-MaxVersion': '4.0',
    'Odata-Version': '4.0',
    "Content-Length": "1181"
}

const headersBatchUpdate = {
    'Content-Type': 'multipart/mixed;boundary=batch_123456',
    'Accept': 'application/json',
    'Odata-MaxVersion': '4.0',
    'Odata-Version': '4.0'
};

const headersFileUpload = {
    'Content-Type': 'application/json',
    'Prefer': 'return=representation,odata.include-annotations="OData.Community.Display.V1.FormattedValue"',
    "cache-control": "no-cache"
}

//UAE PASS

// const CLIENT_ID = "diez_compliance_web_stage";
// const CLIENT_SECRET = "QMpSK4PjgkHzdI1";
const CLIENT_ID = "diez_compliance_web_stage";
const CLIENT_SECRET = "STIjS4yQeEeOlyemO9ts";
const REDIRECT_URI = "https://uat.amlrequirement.diez.ae";
const TOKEN_URL = "https://stg-id.uaepass.ae/idshub/token";
const USERINFO_URL = "https://stg-id.uaepass.ae/idshub/userinfo";

// ACTION_PLAN_ITEM_STATUSES = [
//     { value: 755020000, name: "Draft" },
//     { value: 755020001, name: "In Progress" },
//     { value: 755020002, name: "Under Review" },
//     { value: 755020003, name: "Rejected" },
//     { value: 755020004, name: "Closed" },
//     { value: 755020005, name: "Overdue" },
//     { value: 755020006, name: "Terminated" }
// ];

// Action ITEM status (mde_actionitem.mde_actionitemstatus) - CRM option set
const ACTION_ITEM_STATUSES = [
    { value: 755020000, name: "Draft" },
    { value: 755020001, name: "In Progress" },
    { value: 755020002, name: "Under Review" },
    { value: 755020003, name: "Rejected" },              // CRM label: Return By Inspector
    { value: 755020004, name: "Approved" },
    { value: 755020005, name: "Return by Supervisor" },
    { value: 755020006, name: "Terminated" },
    { value: 755020007, name: "Pending" },
    { value: 755020008, name: "Hold" },
    { value: 755020009, name: "Warning 1" },
    { value: 755020010, name: "Warning 2" },
    { value: 755020011, name: "Warning 3" },
    { value: 755020012, name: "Suspension" },
    { value: 755020013, name: "strike off" }
];

// Action PLAN status (mde_actionplan.mde_actionplanstatus) - CRM option set (different codes from the item status)
const ACTION_PLAN_STATUSES = [
    { value: 755020000, name: "Draft" },
    { value: 755020001, name: "In Progress" },
    { value: 755020002, name: "Under Review" },
    { value: 755020003, name: "Rejected" },              // CRM label: Return by Inspector
    { value: 755020004, name: "Approved" },
    { value: 755020005, name: "Return by Supervisor" },
    { value: 755020006, name: "Terminated" },
    { value: 755020007, name: "Pending" },
    { value: 755020008, name: "Hold" },
    { value: 755020009, name: "Submitted for Internal Review" },
    { value: 755020010, name: "Warning 1" },
    { value: 755020011, name: "Warning 2" },
    { value: 755020012, name: "Warning 3" },
    { value: 755020013, name: "Suspension" },
    { value: 755020014, name: "strike off" }
];

// Action items the client still has to work on (Pending page): In Progress, Pending, Warning 1-3, Suspension, strike off
const PENDING_ACTION_ITEM_STATUS_CODES = [755020001, 755020007, 755020009, 755020010, 755020011, 755020012, 755020013];
// Action item returned by the inspector (Resubmit page)
const REJECTED_ACTION_ITEM_STATUS_CODE = 755020003;
const REJECTED_ACTION_PLAN_STATUS_CODE = 755020003;

// Plan ids (lower case) that have at least one action item in one of the given item statuses.
// Returns null when the lookup fails, so callers can fall back to the plan status.
async function getPlanIdsByActionItemStatus(assessmentUnit, statusCodes) {
    try {
        const statusFilter = statusCodes.map(code => `mde_actionitemstatus eq ${code}`).join(' or ');
        const itemsUrl = `${baseUrl}v9.1/mde_actionitems?$select=_mde_actionplan_value&$filter=_mde_assessmententity_value eq ${assessmentUnit} and (${statusFilter})`;
        const itemsRes = await httpntlmGetAsync({ ...configObj, url: itemsUrl, headers: headersOdata });
        if (itemsRes?.statusCode !== 200) return null;
        return new Set((JSON.parse(itemsRes.body)?.value || [])
            .map(i => String(i?._mde_actionplan_value || '').toLowerCase())
            .filter(Boolean));
    } catch (e) {
        console.error('getPlanIdsByActionItemStatus failed', e);
        return null;
    }
}

BYPASS_QUESTION_RESPONSE_TEXT = '//NOT PART OF SUBMITTED ASSESSMENT//';

const JWT_SECRET = process.env.JWT_SECRET || 'ssjj33wqeqpoiLQJWDELQWKEM(@)#!!@';
const JWT_EXPIRY = '8h';

// Generate a JWT token after successful login
function generateToken(userData) {
    const payload = {
        contactguid: userData.contactguid,
        contactId: userData.contactId,
        assessmentUnitValue: userData.assessmentUnitValue,
        role: userData.role,
        firstname: userData.firstname,
        lastname: userData.lastname,
    };
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
}
const SSO_TOKEN_EXPIRY = '2m';

const usedSsoNonces = new Map(); // nonce -> expiresAt (ms)

setInterval(() => {
    const now = Date.now();
    for (const [key, expiresAt] of usedSsoNonces.entries()) {
        if (now > expiresAt) usedSsoNonces.delete(key);
    }
}, SSO_SESSION_TIMEOUT);

// Middleware: Verify JWT on all protected routes
function authenticateToken(req, res, next) {
    const start = Date.now();                      // Capture start timestamp

    const nowIso = new Date().toISOString();      // Current timestamp

    if (isPublicRoute(req.path)) {
        return next();
    }
    console.log(`[${nowIso}] Started ${req.method} ${req.originalUrl}`);

    const authHeader = req.headers['authorization'];

    const token = authHeader && authHeader.split(' ')[1]; // "Bearer <token>"
    if (!token) {
        // console.log("auth token not found")

        return res.status(401).send({
            body: { data: null, error: 'Authentication required. No token provided.' }
        });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // Attach user info to request
        next();
    } catch (err) {
        return res.status(401).send({
            body: { data: null, error: 'Invalid or expired token. Please login again.' }
        });
    }
}

function authorizeContactAccess(req, contactGuid) {
    // The token contains the authenticated user's contactguid
    // Only allow operations on the user's own contact record
    if (req.user.contactguid !== contactGuid) {
        return false;
    }
    return true;
}

app.use((req, res, next) => {


    // Add security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    res.removeHeader('X-Powered-By');
    res.removeHeader('Server');
    res.removeHeader('X-Arr-Log-Id');
    next();
});

mainApp.use((req, res, next) => {


    // Add security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    res.removeHeader('X-Powered-By');
    res.removeHeader('Server');
    res.removeHeader('X-Arr-Log-Id');
    next();
});

app.get('/', function (req, res) {
    return res.status(404).send('Request Not Found');
});

app.get('/checkServerStatus', function (req, res) {
    // return res.status(200).send('Server is running');
    let respData = { server_status: 'Server is running' };
    return res.status(200).send({
        'body': {
            data: encrypt_value(respData),
            error: null
        }
    });
});
app.get('/config', (req, res) => {
  try {
    const encodedKey = Buffer.from(SECRETKEY).toString('base64');
    const respData = { key: encodedKey };

    return res.status(200).json({
      body: {
        data: respData,
        error: null
      }
    });
  } catch (err) {
    return res.status(500).json({
      body: {
        data: null,
        error: 'Internal server error'
      }
    });
  }
});

const contactRoles = [
    { name: 'Maker', value: 755020000 },
    { name: 'Checker', value: 755020001 }
];

// Utility: Wrap NTLM GET call in a promise
function ntlmGet(config) {
    return new Promise((resolve, reject) => {
        httpntlm.get(config, (err, res) => {
            // console.log('err: '); console.log(err);
            console.log('res: '); console.log(res);
            if (err) return reject(err);
            if (![200, 201, 204].includes(res.statusCode)) return reject(new Error('Request failed'));
            try {
                resolve(JSON.parse(res.body)?.value || []);
            } catch (e) {
                reject(new Error('Invalid JSON'));
            }
        });
    });
}

function ntlmGet2(config) {
    return new Promise((resolve, reject) => {
        httpntlm.get(config, (err, res) => {
            if (err) return reject(err);
            if (![200, 201, 204].includes(res.statusCode)) return reject(new Error('Request failed'));
            try {
                resolve(res?.body || []);
            } catch (e) {
                reject(new Error('Invalid JSON'));
            }
        });
    });
}

// Utility: Send auth response to res
function sendAuthResponse(res, isAuth, errMsg, errorType) {
    return res.status(200).send({
        body: {
            data: encrypt_value(errorType ? { isAuth, errorType } : { isAuth }),
            error: errMsg ? { errMsg } : null
        }
    });
}

// UAE Pass: validate the email + UUID pair in CRM
// StatusCode 200 = ok (IsFirstLogin true when the UUID is not yet stored), 212 = SMALL_ERROR, 214 = BIG_ERROR
async function validateUaeLogin(email, uuid) {
    const config = { ...configObj, url: baseUrl + "v9.1/mde_validateuaelogin", body: JSON.stringify({ Email: email, UUID: uuid }), headers: headers };
    const response = await httpntlmPostAsync(config);
    const body = JSON.parse(response.body);
    // ResponseJson is a JSON string; value[] holds every contact that uses this email
    let contactIds = [];
    try {
        const list = JSON.parse(body?.ResponseJson || '{}')?.value;
        if (Array.isArray(list)) {
            const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            contactIds = [...new Set(list.map(c => c?.contactid).filter(id => typeof id === 'string' && guidRegex.test(id)))];
        }
    } catch (e) {
        console.error('Unable to read ResponseJson of UAE validation');
    }
    return {
        contactIds,
        statusCode: body?.StatusCode,
        success: body?.Success === true,
        code: body?.Code,
        errorType: body?.ErrorType,
        isFirstLogin: body?.IsFirstLogin === true
    };
}

// UAE Pass first login: store the UUID against the contact
async function updateContactUuid(contactGuid, uuid) {
    const config = { ...configObj, url: baseUrl + "v9.1/contacts(" + contactGuid + ")", body: JSON.stringify({ mde_ifzauuid: uuid }), headers: headers };
    const response = await httpntlmPatchAsync(config);
    return [200, 201, 204].includes(response?.statusCode);
}

// Reusable Login Handler
async function handleLogin({ userId, password = '', isUae = false, uuid = null, isSso = false, selectedAssessmentUnitId = null, res = null,isOtp = false,otp ="", otpSentTime ="" }) {
    try {
        // UAE Pass login (uuid is passed only from /uaepass): validate email + UUID with CRM first
        let isFirstUaeLogin = false;
        let uaeContactIds = [];
        if (isUae && uuid) {
            const validation = await validateUaeLogin(userId, uuid);
            console.log("UAE validation :", { statusCode: validation.statusCode, success: validation.success, code: validation.code, errorType: validation.errorType, isFirstLogin: validation.isFirstLogin });
            if (validation.statusCode === 212 || validation.errorType === 'SMALL_ERROR') {
                return { success: false, message: 'Invalid login details', errorType: 'SMALL_ERROR', statusCode: 212 };
            }
            if (validation.statusCode === 214 || validation.errorType === 'BIG_ERROR') {
                return { success: false, message: 'UUID email mismatch', errorType: 'BIG_ERROR', statusCode: 214 };
            }
            if (validation.statusCode !== 200 || !validation.success) {
                return { success: false, message: 'UAE login validation failed' };
            }
            isFirstUaeLogin = validation.isFirstLogin;
            uaeContactIds = validation.contactIds;
        }

        let contactUrl = "";
        if (isSso) {
            console.log("_________#######____________SSO login_________#######____________")
            contactUrl = `${baseUrl}v9.1/contacts?$select=contactid,mde_contactid,mde_password,fullname,mobilephone,mde_isthecontactregistered,mde_role,firstname,lastname,statecode,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode,mde_customergroup)&$filter=mde_username eq '${userId}' and ((contains(mde_contacttype1,'Primary') and mde_contactrecordtype1 eq 'Portal User') or (contains(mde_contacttype1,'Primary') and mde_AssessmentUnit/mde_customergroup ne 'IFZA' and mde_contactrecordtype1 eq null))`
        } else if (isUae) {
            console.log("_________******____________UAE login_________******____________")
            contactUrl = `${baseUrl}v9.1/contacts?$select=contactid,mde_contactid,mde_password,fullname,mobilephone,mde_isthecontactregistered,mde_role,firstname,lastname,statecode,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode,mde_customergroup)&$filter=emailaddress1 eq '${userId}' and ((mde_contactrecordtype1 eq 'First Manager' and mde_AssessmentUnit/mde_customergroup eq 'IFZA'))`
        } else if (isOtp){
            console.log("_________******____________UAE login with OTP_________******____________")
            contactUrl =`${baseUrl}v9.1/contacts?$select=contactid,mde_contactid,mde_password,fullname,mobilephone,mde_isthecontactregistered,mde_role,firstname,lastname,statecode,mde_otpvalue,mde_otpsenttime,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode,mde_customergroup)&$filter=emailaddress1 eq '${userId}' and ((mde_contactrecordtype1 eq 'First Manager' and mde_AssessmentUnit/mde_customergroup eq 'IFZA'))`
        } 
        
        else {
            console.log("_____________________Password login_________________________")
            contactUrl = `${baseUrl}v9.1/contacts?$select=contactid,mde_contactid,mde_password,fullname,mobilephone,mde_isthecontactregistered,mde_role,firstname,lastname,statecode,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode,mde_customergroup)&$filter=emailaddress1 eq '${userId}' and ((mde_contactrecordtype1 eq 'First Manager' and mde_AssessmentUnit/mde_customergroup eq 'IFZA') or (contains(mde_contacttype1,'Primary') and mde_AssessmentUnit/mde_customergroup eq 'DSO') or (contains(mde_contacttype1,'Primary') and mde_contactrecordtype1 eq 'Portal User'))`
            console.log("Email :", userId)
        }
        // const contactUrl = `${baseUrl}v9.1/contacts?$select=contactid,mde_contactid,mde_password,fullname,mobilephone,mde_isthecontactregistered,mde_role,firstname,lastname,statecode,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode)&$filter=emailaddress1 eq '${userId}'`;
        const contactConfig = { ...configObj, url: contactUrl, headers: headersOdata };
        // console.log(" username ",configObj.username)
        const contacts = await ntlmGet(contactConfig);
        // console.log("contacts ", contacts)
        // console.log("issso ", isSso)
        if (!contacts.length && isUae) { //only uae pass
            const url = baseUrl + "v9.1/contacts?$select=contactid,mde_contactid,mde_password,fullname,mobilephone,mde_isthecontactregistered,mde_role,firstname,lastname,statecode,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode,mde_customergroup)&$filter=emailaddress1 eq '" + userId + "'";
            const config = { ...configObj, url: url, headers: headersOdata };

            const contacts2 = await ntlmGet(config);
            if (!contacts2.length) {
                if (res) return sendAuthResponse(res, false, 'user is not present');
                return { success: false, message: 'User not present', ...(uuid ? { errorType: 'SMALL_ERROR', statusCode: 212 } : {}) };
            }
        }
        if (!contacts.length) {
            if (res) return sendAuthResponse(res, false, 'User not found');
            // UAE Pass: CRM validation passed but no matching contact for the login, show the small error
            return { success: false, message: 'Invalid user', ...(isUae && uuid ? { errorType: 'SMALL_ERROR', statusCode: 212 } : {}) };
        }
        // Find contact based on selectedAssessmentUnitId if provided
        let user;
        if (selectedAssessmentUnitId) {
            user = contacts.find(c => c._mde_assessmentunit_value === selectedAssessmentUnitId);
            if (!user) {
                if (res) return sendAuthResponse(res, false, 'Selected Assessment Entity does not match any user contact');
                return { success: false, message: 'Selected Assessment Entity does not match any user contact' };
            }
        } else {
            user = contacts[0];
        }
        // if(isSso && user?.mde_AssessmentUnit && user.mde_AssessmentUnit.mde_customergroup != "IFZA"){
        //     if (res) return sendAuthResponse(res, false, 'Non ifza user');
        //     return { success: false, message: 'Invalid User Id' };
        // }
        // const user = contacts[0];
        console.log(user);
        if (user.statecode === 1 || user.mde_AssessmentUnit?.statecode === 1) {
            if (res) return sendAuthResponse(res, false, 'Contact/Assessment Entity has been deactivated');
            return { success: false, message: 'Contact/Assessment Entity has been deactivated' };
        }

        // UAE Pass first login: save the UUID in CRM, fail the login if it cannot be saved
        if (isUae && uuid && isFirstUaeLogin) {
            // first login: save the UUID on every contact CRM returned, plus the contact being logged in
            const contactIdsToUpdate = [...new Set([...uaeContactIds, user.contactid])];
            const results = await Promise.all(contactIdsToUpdate.map(async (contactId) => {
                try {
                    const isSaved = await updateContactUuid(contactId, uuid);
                    if (!isSaved) console.error('UAE UUID update failed for contact', contactId);
                    return isSaved;
                } catch (e) {
                    console.error('UAE UUID update error for contact', contactId, e.message || e);
                    return false;
                }
            }));
            const isUuidSaved = results.every(Boolean);
            if (!isUuidSaved) {
                if (res) return sendAuthResponse(res, false, 'Unable to update UAE user details');
                return { success: false, message: 'Unable to update UAE user details' };
            }
        }

        if (!isSso && !isUae && user.mde_password !== password && !isOtp) {
            if (res) return sendAuthResponse(res, false, 'Invalid User Id / Password');
            return { success: false, message: 'Invalid User Id / Password' };
        }
         else if (isOtp){
        if(otp != user.mde_otpvalue){
            //1. OTP valid
             if (res) return sendAuthResponse(res, false, 'Invalid Otp');
            return { success: false, message: 'Invalid Otp' };
        }
        // 2. Check OTP Expiry
        const otpSentTimeFromCrm = Number(user.mde_otpsenttime); // make sure it's a number
        const currentTime = Date.now(); // current timestamp in ms
        const OTP_VALIDITY_MS = 15 * 60 * 1000; // 30 minutes
        console.log("OTP Sent Time (CRM):", otpSentTimeFromCrm);
        console.log("Current Time:", currentTime);
        console.log("Difference (minutes):", (currentTime - otpSentTimeFromCrm) / 60000);
        if (isNaN(otpSentTimeFromCrm) || currentTime - otpSentTimeFromCrm > OTP_VALIDITY_MS) {
        if (res) return sendAuthResponse(res, false, 'OTP has expired');
        return { success: false, message: 'OTP has expired' };
        }
        }

        const roleName = contactRoles.find(r => r.value === user.mde_role)?.name || 'Maker';

        //const accountUrl = `${baseUrl}v9.1/accounts?$select=mde_executormakerchecker&$filter=accountid eq ${user._mde_assessmentunit_value}`;

        const accountUrl = `${baseUrl}v9.1/accounts(${user._mde_assessmentunit_value})?$expand=mde_SegmentandIndustry($select=new_name)&$select=name,mde_customergroup,mde_executormakerchecker,mde_recordtypename`;
        const accountConfig = { ...configObj, url: accountUrl, headers: headersOdata };
        const accountsRes = await ntlmGet2(accountConfig);
        const accounts = JSON.parse(accountsRes);

        const isEnabled = !!accounts[0]?.mde_executormakerchecker;
        const recordType = accounts?.mde_SegmentandIndustry?.new_name;
        const customerGroup = accounts?.mde_customergroup;

        const respData = {
            isAuth: true,
            contactId: user.mde_contactid,
            contactguid: user.contactid,
            firstname: user.firstname,
            lastname: user.lastname,
            email: userId,
            assessmentUnitValue: user._mde_assessmentunit_value,
            role: isEnabled ? roleName : 'Maker',
            executorMakerCheckerEnabled: isEnabled,
            recordType: recordType,
            customerGroup: customerGroup,
            firsttime: user.mde_isthecontactregistered
        };

        const token = generateToken(respData);

        if (res) {
            return res.status(200).send({
                body: {
                    data: encrypt_value(respData),
                    token: token,
                    error: null
                }
            });
        }

        return {
            success: true,
            data: respData,
            token: token
        };

    } catch (err) {
        console.error('Login error:', err.message || err);
        if (res) {
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Login Server Error'
                }
            });
        }
        return { success: false, message: 'Server Error' };
    }
}

// async function handleLogin({ userId, password = '', isSso = false, res = null }) {
//     try {
//         // console.log('handleLogin started for userId:', userId);

//         const contactUrl = `${baseUrl}v9.1/contacts?$select=contactid,mde_contactid,mde_password,fullname,mobilephone,mde_isthecontactregistered,mde_role,firstname,lastname,statecode,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode)&$filter=emailaddress1 eq '${userId}'`;
//         // console.log('Constructed contactUrl:', contactUrl);

//         const contactConfig = { ...configObj, url: contactUrl, headers: headersOdata };
//         // console.log('contactConfig prepared:', contactConfig);

//         const contacts = await ntlmGet(contactConfig);
//         // console.log('Received contacts:', contacts);

//         if (!contacts.length) {
//             // console.log('No contacts found for userId:', userId);
//             if (res) return sendAuthResponse(res, false, 'Invalid User Id / Password');
//             return { success: false, message: 'Invalid User Id / Password' };
//         }

//         const user = contacts[0];
//         // console.log('User details:', user);

//         if (user.statecode === 1 || user.mde_AssessmentUnit?.statecode === 1) {
//             // console.log('User or Assessment Unit is deactivated:', { userState: user.statecode, assessmentUnitState: user.mde_AssessmentUnit?.statecode });
//             if (res) return sendAuthResponse(res, false, 'Contact/Assessment Entity has been deactivated');
//             return { success: false, message: 'Contact/Assessment Entity has been deactivated' };
//         }

//         if (!isSso) {
//             // console.log('Non-SSO login. Validating password...');
//             // Important: You might hash/compare passwords securely in real apps
//             if (user.mde_password !== password) {
//                 // console.log('Password mismatch for userId:', userId);
//                 if (res) return sendAuthResponse(res, false, 'Invalid User Id / Password');
//                 return { success: false, message: 'Invalid User Id / Password' };
//             }
//         } else {
//             // console.log('SSO login detected, skipping password validation');
//         }

//         const roleName = contactRoles.find(r => r.value === user.mde_role)?.name || 'Maker';
//         // console.log('Role assigned to user:', roleName);

//         const accountUrl = `${baseUrl}v9.1/accounts(${user._mde_assessmentunit_value})?$expand=mde_SegmentandIndustry($select=new_name)&$select=name,mde_customergroup,mde_executormakerchecker,mde_recordtypename`;
//         // console.log('Constructed accountUrl:', accountUrl);

//         const accountConfig = { ...configObj, url: accountUrl, headers: headersOdata };
//         // console.log('accountConfig prepared:', accountConfig);

//         const accountsRes = await ntlmGet2(accountConfig);
//         // console.log('Account response:', accountsRes);

//         const accounts = JSON.parse(accountsRes);
//         // console.log('Parsed accounts:', accounts);

//         const isEnabled = !!accounts[0]?.mde_executormakerchecker;
//         const recordType = accounts?.mde_SegmentandIndustry?.new_name;
//         const customerGroup = accounts?.mde_customergroup;

//         // console.log('Executor Maker Checker enabled:', isEnabled);
//         // console.log('Record Type:', recordType);
//         // console.log('Customer Group:', customerGroup);

//         const respData = {
//             isAuth: true,
//             contactId: user.mde_contactid,
//             contactguid: user.contactid,
//             firstname: user.firstname,
//             lastname: user.lastname,
//             email: userId,
//             assessmentUnitValue: user._mde_assessmentunit_value,
//             role: isEnabled ? roleName : 'Maker',
//             executorMakerCheckerEnabled: isEnabled,
//             recordType: recordType,
//             customerGroup: customerGroup,
//             firsttime: user.mde_isthecontactregistered
//         };
//         // console.log('Response data prepared:', respData);

//         const token = generateToken(respData);
//         // console.log('JWT token generated');

//         if (res) {
//             // console.log('Sending response via express res');
//             return res.status(200).send({
//                 body: {
//                     data: encrypt_value(respData),
//                     token: token,
//                     error: null
//                 }
//             });
//         }

//         // console.log('Returning success object');
//         return {
//             success: true,
//             data: respData,
//             token: token
//         };

//     } catch (err) {
//         console.error('Login error:', err.message || err);
//         if (res) {
//             return res.status(500).send({
//                 body: {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         }
//         return { success: false, message: 'Server Error' };
//     }
// }

app.post('/loginlogs', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let cguid = decryptedRqst.contactguid;
    let firsttime = decryptedRqst.firsttime;

    if (firsttime) {
        return res.status(200).send({
            'body': {
                data: null,
                error: null
            }
        });
    }

    let rqstBody = JSON.stringify({
        mde_isthecontactregistered: true
    });

    let url = baseUrl + "v9.1/contacts(" + cguid + ")";
    let config = { ...configObj, url: url, body: rqstBody, headers: headers };

    httpntlm.patch(config, function success(error, response) {
        // 3. Handle physical connection errors first
        if (error) {
            console.error('NTLM Error:', error);
            return res.status(500).send({
                'body': { data: null, error: 'Connection Error' }
            });
        }

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let respData = {};
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/logindate', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);

    if (!decryptedRqst?.contactguid || !decryptedRqst?.email || !decryptedRqst?.firstname) {
        return res.status(400).send({ body: { data: null, error: 'Missing required fields in request' } });
    }

    let cguid = decryptedRqst.contactguid;
    let name = decryptedRqst.firstname + ' ' + (decryptedRqst.lastname || '');

    let email = decryptedRqst.email;
    if (Array.isArray(email)) {
        email = email[0];
    }

    let rqstBody = JSON.stringify({
        "mde_emailid": email,
        "mde_name": name,
        "mde_contact@odata.bind": `/contacts(${cguid})`,
        "mde_logindatetime": new Date().toISOString()
    });

    let url = baseUrl + "v9.1/mde_portaluserlogins";
    let config = { ...configObj, url: url, body: rqstBody, headers: headers };

    httpntlm.post(config, function success(error, response) {
        if (error) {
            console.error('NTLM Error:', error);
            return res.status(500).send({
                body: { data: null, error: 'Connection Error' }
            });
        }

        if ([200, 201, 204].includes(response?.statusCode)) {
            let respData = {};
            return res.status(200).send({
                body: {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else {
            let responseData = null;
            try {
                responseData = JSON.parse(response.body);
            } catch (err) {
                responseData = response.body || null;
            }
            return res.status(500).send({
                body: {
                    data: responseData,
                    error: 'Server Error'
                }
            });
        }
    });
});

// POST route for normal login
app.post('/login', async (req, res) => {
    const { userId, password, isSso = false,isOtp = false,otp,otpSentTime } = decrypt_value(req.body.rqstBody);
    await handleLogin({ userId, password, isSso, res,isOtp,otp,otpSentTime });
});

// 1. Service Provider (your Node app)
const sp = new saml2.ServiceProvider({
    entity_id: "https://uat.amlrequirement.diez.ae/api/saml",  // MUST match Connected App
    assert_endpoint: "https://uat.amlrequirement.diez.ae/api/saml/acs",  // MUST match Connected App
    force_authn: false,
    allow_unencrypted_assertion: true
});

const sp2 = new saml2.ServiceProvider({
    entity_id: "https://uat.amlrequirement.diez.ae/api/saml",  // MUST match Connected App
    assert_endpoint: "https://uat.amlrequirement.diez.ae/api/saml/acs/dafz",  // MUST match Connected App
    force_authn: false,
    allow_unencrypted_assertion: true
});

// 2. Identity Provider (Salesforce) 
//dso (dso - dev)
const idp = new saml2.IdentityProvider({
    sso_login_url: "https://dieza--diezaqa.sandbox.my.salesforce.com/idp/endpoint/HttpRedirect",
    entity_id: "https://dieza.my.salesforce.com",
    certificates: [require("fs").readFileSync("salesforce-cert-uat.pem").toString()]
});
// sso_login_url: "https://dieza--diezaqa.sandbox.my.salesforce.com/idp/endpoint/HttpRedirect",


// dso (dso - dev)

// const idp = new saml2.IdentityProvider({
//     sso_login_url: "https://dieza--diezadev.sandbox.my.salesforce.com/idp/endpoint/HttpRedirect",
//     entity_id: "https://dieza.my.salesforce.com",
//     certificates: [require("fs").readFileSync("salesforce-cert-uat.pem").toString()]
// });

// for dafz & dcc (devepay)
const idp2 = new saml2.IdentityProvider({
    sso_login_url: "https://dafz--devepay.sandbox.my.salesforce.com/idp/endpoint/HttpRedirect",
    entity_id: "https://dafz--devepay.sandbox.my.salesforce.com",
    certificates: [require("fs").readFileSync("salesforce-cert-dafz-uat.pem").toString()]
});

async function handleSamlAssertion(serviceProvider, identityProvider, req, res) {
    serviceProvider.post_assert(identityProvider, { request_body: req.body }, async (err, saml_response) => {
        if (err) {
            console.error("SAML assertion failed:", err);
            return res.redirect("/#/login?error=sso_failed");
        }

        console.log("saml_response result:" + JSON.stringify(saml_response));

        // const userEmail = saml_response?.user?.attributes?.email || saml_response?.user?.nameID;
        // if (!userEmail) {
        //     return res.redirect("/#/login?error=email_not_found");
        // }
        let userID = '';
        if (saml_response?.user && saml_response?.user?.attributes && saml_response?.user?.attributes?.username.length > 0 && saml_response?.user?.attributes?.username[0]) {
            userID = saml_response?.user?.attributes?.username[0];
        }
        // console.log("userid ",userID)
        if (!userID || userID == '') {
            return res.redirect("/#/login?error=userid_not_found");
        }
        try {
            console.log("userID:" + JSON.stringify(userID));
            const result = await handleLogin({ userId: userID, isSso: true });
            console.log("CRM Response:" + JSON.stringify(result));

            if (!result.success) {
                return res.redirect(`/#/login?error=login_failed`);
            }

            // Unique nonce — prevents token replay
            const nonce = Crypto.randomBytes(16).toString('hex');

            // Sign a short-lived JWT containing user data + nonce
            const ssoToken = jwt.sign(
                {
                    ssoPayload: result.data,
                    ssoToken: result.token,
                    nonce: nonce,
                    type: 'sso_exchange'
                },
                JWT_SECRET,
                { expiresIn: SSO_TOKEN_EXPIRY }
            );

            console.log("SSO token created for:", userID);

            // Angular reads 'nonce' param — we pass the JWT as the nonce value
            return res.redirect(`/#/login?sso=true&nonce=${encodeURIComponent(ssoToken)}`);

        } catch (e) {
            console.error("SSO error:", e);
            return res.redirect("/#/login?error=internal_error");
        }
    });
}

app.post("/saml/acs", async (req, res) => {
    console.log("Received SAML assertion for default ACS.");
    await handleSamlAssertion(sp, idp, req, res);
});

// --- Your new /saml/acs/dafz route, reusing the common function ---
app.post("/saml/acs/dafz", async (req, res) => {
    console.log("Received SAML assertion for DAFZ ACS.");
    await handleSamlAssertion(sp2, idp2, req, res);
});

// GET: Angular client hits this after frontend login page loads
app.post("/sso/result", express.json(), (req, res) => {
    try {
        // Angular sends param named 'nonce' — it now contains the JWT
        const { nonce: ssoToken } = req.body;

        if (!ssoToken) {
            console.log("sso/result: no token provided");
            return res.status(400).send({ error: "Missing token" });
        }

        // Verify signature + expiry in one call
        let decoded;
        try {
            decoded = jwt.verify(ssoToken, JWT_SECRET);
        } catch (jwtErr) {
            if (jwtErr.name === 'TokenExpiredError') {
                console.log("sso/result: token expired");
                return res.status(410).send({ error: "SSO session expired" });
            }
            console.log("sso/result: invalid token -", jwtErr.message);
            return res.status(403).send({ error: "Invalid token" });
        }

        // Validate this is specifically an SSO exchange token
        if (decoded.type !== 'sso_exchange') {
            console.log("sso/result: wrong token type");
            return res.status(403).send({ error: "Invalid token type" });
        }

        // Replay protection — each token can only be used once
        if (usedSsoNonces.has(decoded.nonce)) {
            console.log("sso/result: token already used");
            return res.status(403).send({ error: "Token already used" });
        }

        // Mark nonce as used until JWT's own expiry (decoded.exp is in seconds)
        usedSsoNonces.set(decoded.nonce, decoded.exp * 1000);

        // Reconstruct full response matching old session-based code
        const ssoUserData = decoded.ssoPayload;
        const ssoAuthToken = decoded.ssoToken;

        const respData = {
            isAuth: ssoUserData?.isAuth,
            contactId: ssoUserData?.contactId,
            contactguid: ssoUserData?.contactguid,
            firstname: ssoUserData?.firstname,
            lastname: ssoUserData?.lastname,
            email: ssoUserData?.email,
            assessmentUnitValue: ssoUserData?.assessmentUnitValue,
            role: ssoUserData?.role,
            executorMakerCheckerEnabled: ssoUserData?.executorMakerCheckerEnabled,
            recordType: ssoUserData?.recordType,
            customerGroup: ssoUserData?.customerGroup,
            firsttime: ssoUserData?.firsttime
        };

        console.log("sso/result: success for", ssoUserData?.email);

        return res.status(200).send({
            body: {
                data: encrypt_value(respData),
                token: ssoAuthToken,
                error: null
            }
        });

    } catch (err) {
        console.log("sso/result error", err);
        return res.status(500).send({ error: "SSO Internal server error", errors: JSON.stringify(err.message) });
    }
});

// app.post("/uaepass", async (req, res) => {
//     const { code, state } = req.body;
//     if (!code) {
//         return res.status(400).send("Missing authorization code");
//     }

//     try {
//         // Step 2: Exchange code for token
//         const tokenResponse = await axios.post(
//             TOKEN_URL,
//             null,
//             {
//                 params: {
//                     grant_type: "authorization_code",
//                     redirect_uri: REDIRECT_URI,
//                     code: code,
//                 },
//                 headers: {
//                     "Content-Type": "application/x-www-form-urlencoded",
//                     Authorization:
//                         "Basic " +
//                         Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64"),
//                 },
//             }
//         );

//         const { access_token } = tokenResponse.data;

//         // Step 3: Get user info
//         const userResponse = await axios.get(USERINFO_URL, {
//             headers: {
//                 Authorization: `Bearer ${access_token}`,
//             },
//         });

//         email = userResponse?.data.email;

//         const result = await handleLogin({ userId: email, isSso: true });
//         if (result.data) {
//             return res.status(200).send({
//                 body: {
//                     data: encrypt_value(result.data),
//                     error: null
//                 }
//             });
//         } else {
//             sendAuthResponse(res, false, 'Invalid User Id / Password');
//         }
//     } catch (error) {
//         console.error(error.response?.data || error.message);
//         return res.status(500).json({ error: "Failed to exchange token or get user info" });
//     }
// });

app.post("/uaepass", async (req, res) => {
    const { code, state } = req.body;
    if (!code) {
        console.error("Missing authorization code")
        return res.status(400).send("Missing authorization code");
    }

    try {
        // Step 2: Exchange code for token
        const tokenResponse = await axios.post(
            TOKEN_URL,
            null,
            {
                params: {
                    grant_type: "authorization_code",
                    redirect_uri: REDIRECT_URI,
                    code: code,
                },
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                    Authorization:
                        "Basic " +
                        Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64"),
                },
            }
        );
        
        console.log("uae pass token response",tokenResponse);
        const { access_token } = tokenResponse.data;
        if (!access_token) {
            console.error("No access token received");
            return res.status(500).json({ error: "No access token received" });
        }

        // Step 3: Get user info
        const userResponse = await axios.get(USERINFO_URL, {
            headers: {
                Authorization: `Bearer ${access_token}`,
            },
        });
        console.log(userResponse);
        const email = userResponse?.data.email;
        if (!email) {
            console.error("No email found in user info");
            return res.status(500).json({ error: "No email found in user info" });
        }
        console.log("Email :", email)
       const uuid = userResponse?.data.uuid || userResponse?.data.sub;
        if (!uuid) {
            console.error("No uuid found in user info");
            return res.status(500).json({ error: "No uuid found in user info" });
        }
        const result = await handleLogin({ userId: email, uuid, isUae: true });
        console.log("CRM Response :", result)
        if (result?.data) {
            const dataWithToken = {
                ...result.data,
                token: result.token,
            }

            return res.status(200).send({
                body: {
                    data: encrypt_value(dataWithToken),
                    error: null
                }
            });
        } else {
            sendAuthResponse(res, false, result?.message, result?.errorType);
        }
    } catch (error) {
        console.error(error.response?.data || error.message || error);
        return res.status(500).json({ error: "Failed to exchange token or get user info" });
    }
});
app.post("/loginAssessmentAccountForUaePass", async (req, res) => {
    console.log("loginAssessmentAccountForUaePass called")
    const { email, selectedAccount } = req.body;
    console.log(email, selectedAccount)
    if (!email || !selectedAccount) {
        return res.status(400).send("Missing contact details");
    }

    try {
        const result = await handleLogin({ userId: email, isUae: true, selectedAssessmentUnitId: selectedAccount });
        console.log("result after handle login ", result)
        if (result.data) {
            const dataWithToken = {
                ...result.data,
                token: result.token,
            }

            return res.status(200).send({
                body: {
                    data: encrypt_value(dataWithToken),
                    error: null
                }
            });
        } else {
            sendAuthResponse(res, false, 'Invalid User Id / Password');
        }
    } catch (error) {
        console.error(error.response?.data || error.message || error);
        return res.status(500).json({ error: "Failed to exchange token or get user info" });
    }
});

app.post('/sendEmailWithOtp', async function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    console.log(decryptedRqst);
    let userEmail = decryptedRqst.contactguid;
    
    const contactUrl = `${baseUrl}v9.1/contacts?$select=contactid,mde_contactid,mde_password,fullname,mobilephone,mde_isthecontactregistered,mde_role,firstname,lastname,statecode,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode,mde_customergroup)&$filter=emailaddress1 eq '${userEmail}' and ((mde_contactrecordtype1 eq 'First Manager' and mde_AssessmentUnit/mde_customergroup eq 'IFZA'))`

    const contactConfig = { ...configObj, url: contactUrl, headers: headersOdata };
    const contacts = await ntlmGet(contactConfig);
    
    if (!contacts.length) {
            if (res) return sendAuthResponse(res, false, 'We could not find an account associated with this email address. Please verify the email and try again, or contact DIEZ Support for assistance.');
            return { success: false, message: 'We could not find an account associated with this email address. Please verify the email and try again, or contact DIEZ Support for assistance.' };
        }

    let user;
    user = contacts[0];
    console.log(user.contactid);
    // Make sure cguid is defined
    let cguid = user.contactid;   // <-- uncomment / add this

    //let contactGuid = ifSetPswrd ? decrypt_value(cguid) : decrypt_otp_guid(cguid);
    let contactGuid = cguid;
    let rqstBodyOTP = "{'mde_otpvalue':'" + decryptedRqst.generatedOtp + "', 'mde_isotpsent': true, 'mde_wrongotpcount':" + decryptedRqst.countAttempt + ", 'mde_resendotpcount':" + decryptedRqst.countAttemptResend + ", 'mde_otpsenttime':'" + decryptedRqst.otpSentTime + "'}";

    let urlOTP = baseUrl + "v9.1/contacts(" + contactGuid + ")";
    

    let config = { ...configObj, url: urlOTP, body: rqstBodyOTP, headers: headers };

    httpntlm.patch(config, function (error, response) {
        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let respData = {};
            respData['isEmailSent'] = true;
            return res.status(200).send({
                body: {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else {
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/updateWrongOtpCount', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let generatedOtp = decryptedRqst.generatedOtp;
    let cguid = decryptedRqst.contactguid;
    let ifSetPswrd = decryptedRqst.ifSetPswrd;
    let ivAuth;
    let errorData = {};
    if (decryptedRqst.auth) {
        ivAuth = decryptedRqst.auth;
    }

    let contactGuid = ifSetPswrd ? decrypt_value(cguid) : decrypt_guid(cguid, ivAuth);

    let rqstBodyOTP = { mde_otpvalue: generatedOtp, mde_wrongotpcount: decryptedRqst.countAttempt, mde_resendotpcount: decryptedRqst.countAttemptResend };
    if (decryptedRqst.countAttempt >= 3 || decryptedRqst.countAttemptResend >= 3) {
        generatedOtp = null;
        rqstBodyOTP = { mde_otpvalue: generatedOtp, mde_isotpsent: false, mde_wrongotpcount: decryptedRqst.countAttempt, mde_resendotpcount: decryptedRqst.countAttemptResend };
    }
    let urlOTP = baseUrl + "v9.1/contacts(" + contactGuid + ")";
    let config = { ...configObj, url: urlOTP, body: JSON.stringify(rqstBodyOTP), headers: headers };

    httpntlm.patch(config, function success(error, response) {

        //console.log('updateWrongOtpCount api error: ', error);
        //console.log('updateWrongOtpCount api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let respData = {};
            respData['success'] = true;
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });


});

app.post('/changePassword', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let contactguid = decryptedRqst.contactguid;
    let errorData = {};

    // let rqstBody = "{'mde_password':'" + decryptedRqst.password + "'}";
    let rqstBody = { mde_password: decryptedRqst.password };
    let url = baseUrl + "v9.1/contacts(" + contactguid + ")";
    let config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };

    httpntlm.patch(config, function success(error, response) {
        //console.log('changePassword api error: ', error);
        //console.log('changePassword api response: ', response);
        let respData = {};
        // let errorMsg = '';
        if (response?.statusCode == 204) {
            respData['isPasswordChanged'] = true;
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {

            let errorData = JSON.parse(response?.body);
            // errorMsg = errorData.error.message;
            return res.status(200).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });
});

app.post('/registration', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let cguid = decryptedRqst.contactguid;
    let ivAuth = decryptedRqst.auth;
    let errorData = {};
    let contactguid = decrypt_guid(cguid, ivAuth);
    let countrycode = '+' + decryptedRqst.countrycode;
    // let firstname = decryptedRqst.firstname?.replaceAll("'","’");
    // let lastname = decryptedRqst.lastname?.replaceAll("'","’");
    let firstname = decryptedRqst.firstname;
    let lastname = decryptedRqst.lastname;
    // let rqstBody = "{'firstname':'" + firstname + "','lastname':'" + lastname +"', 'mde_password':'" + decryptedRqst.password + "', 'mde_countrycode':'" + countrycode + "', 'mobilephone':'" + decryptedRqst.mobile + "', 'mde_emiratesid':'" + decryptedRqst.emirateId + "', 'mde_isthecontactregistered': true }";
    let rqstBody = { firstname: firstname, lastname: lastname, mde_password: decryptedRqst.password, mde_countrycode: countrycode, mobilephone: decryptedRqst.mobile, mde_emiratesid: decryptedRqst.emirateId, mde_isthecontactregistered: true };

    let url = baseUrl + "v9.1/contacts(" + contactguid + ")";
    // let config = {...configObj, url : url, body: rqstBody, headers : headers};
    let config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };
    httpntlm.patch(config, function success(error, response) {
        //console.log('registration api error: ', error);
        //console.log('registration api response: ', response);
        let respData = {};
        let errorMsg = '';
        if (response?.statusCode == 204) {
            respData['isRegistered'] = true;
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {

            let errorData = JSON.parse(response?.body);
            errorMsg = (errorData?.error?.message == 'Contact with same email or mobile number already exist') ? errorData.error.message : 'Server Error';
            return res.status(200).send({
                'body': {
                    data: null,
                    error: errorMsg
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });
});

app.post('/createCase', function (req, res, next) {
    let caseCategories = [{ name: 'User Access Request', value: 755020000 }, { name: 'General Issues', value: 755020001 }, { name: 'Functional Change', value: 755020002 }];
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let title = decryptedRqst.title;
    let contactId = decryptedRqst.contactId;
    let firstname = decryptedRqst.firstname;
    let lastname = decryptedRqst.lastname;
    let email = decryptedRqst.email;
    let mobile = decryptedRqst.mobile;
    let countrycode = decryptedRqst.countrycode;
    let description = decryptedRqst.description;
    let caseType = decryptedRqst.caseType;
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let errorData = {};

    let urlContactStatus = baseUrl + "v9.1/contacts?$filter=contactid eq " + contactId;
    let configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };

    httpntlm.get(configContactStatus, function success(error, response) {
        //console.log('checkIfContactActivated api error: ', error);
        //console.log('checkIfContactActivated api response: ', response);

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            if (resp?.length > 0) {
                if (resp[0]?.mde_AssessmentUnit?.statecode == 1 || resp[0]?.statecode == 1) {
                    errorMsg = 'The Assossicated Assessment Entity has deactivated';
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: errorMsg
                        }
                    });
                } else {
                    let caseCategory;
                    caseCategories.forEach(ele => {
                        if (ele.name == caseType) {
                            caseCategory = ele?.value;
                        }
                    });
                    let rqstBody;
                    if (caseType == 'User Access Request') {
                        // rqstBody = "{'title':'" + title + "','customerid_contact@odata.bind': 'contacts(" + contactId +")','description':'" + description +"', 'mde_casecategory':" + caseCategory +", 'mde_userrequestemailid':'" + email + "', 'mde_userrequestlastname':'" + lastname + "', 'mde_userrequestfirstname':'" + firstname + "', 'mde_userrequestmobilenumber':'" + mobile + "', 'mde_countrycode':'" + countrycode + "', 'mde_AssessmentUnit@odata.bind':'mde_assessmentunits(" + assessmentUnit + ")', 'mde_requestorigin':755020000}";
                        rqstBody = { title: title, "customerid_contact@odata.bind": "contacts(" + contactId + ")", description: description, mde_casecategory: caseCategory, mde_userrequestemailid: email, mde_userrequestlastname: lastname, mde_userrequestfirstname: firstname, mde_userrequestmobilenumber: mobile, mde_countrycode: countrycode, "mde_AssessmentUnit@odata.bind": "mde_assessmentunits(" + assessmentUnit + ")", mde_requestorigin: 755020000 };

                    } else {
                        // rqstBody = "{'title':'" + title + "','customerid_contact@odata.bind': 'contacts(" + contactId +")','description':'" + description +"', 'mde_casecategory':" + caseCategory +", 'mde_AssessmentUnit@odata.bind':'mde_assessmentunits(" + assessmentUnit + ")', 'mde_requestorigin': 755020000}";
                        rqstBody = { title: title, "customerid_contact@odata.bind": "contacts(" + contactId + ")", description: description, mde_casecategory: caseCategory, "mde_AssessmentUnit@odata.bind": "mde_assessmentunits(" + assessmentUnit + ")", mde_requestorigin: 755020000 };

                    }
                    //console.log('create case rqstbody: ', rqstBody);
                    // let url = baseUrl + "v9.1/incidents";
                    // let url = baseUrl + "v9.1/incidents?$filter=_mde_assessmententity_value eq " + assessmentUnit;
                    let url = baseUrl + "v9.1/incidents?$filter=_mde_assessmentunit_value eq " + assessmentUnit
                    let config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };

                    httpntlm.post(config, function success(error, response) {
                        //console.log('createCase api error: ', error);
                        //console.log('createCase api response: ', response);
                        let respData = {}
                        if (response?.statusCode == 204) {
                            respData['isCaseCreated'] = true;
                            let incidentIdUrl;
                            if (caseType == 'User Access Request') {
                                incidentUrl = baseUrl + "v9.1/incidents?$filter=_mde_assessmentunit_value eq " + assessmentUnit + " or _customerid_value eq " + contactId + " and mde_userrequestemailid eq '" + email + "'&$orderby=createdon desc&$top=1"
                                // incidentIdUrl = baseUrl + "v9.1/incidents?$filter= _customerid_value eq " + contactId + " and mde_userrequestemailid eq '" + email + "'and $orderby=createdon desc and $top=1";
                            } else {
                                // incidentIdUrl = baseUrl +
                                //     "v9.1/incidents?" +
                                //     "$filter=_mde_assessmententity_value eq '" + assessmentUnit + "' and _customerid_value eq '" + contactId + "'" +
                                //     "&$orderby=createdon desc" +
                                //     "&$top=1";
                                // const filter = `_mde_assessmententity_value eq '${assessmentUnit}' and _customerid_value eq '${contactId}'`;
                                // const queryParams = `$filter=${encodeURIComponent(filter)}&$orderby=createdon desc&$top=1`;

                                // incidentIdUrl = baseUrl + "v9.1/incidents?" + queryParams;

                                incidentIdUrl = baseUrl + "v9.1/incidents?$filter=_mde_assessmentunit_value eq " + assessmentUnit + " or _customerid_value eq " + contactId + "&$orderby=createdon desc&$top=1"
                                // incidentIdUrl = baseUrl + "v9.1/incidents?$filter=_customerid_value eq " + contactId + " and $orderby=createdon desc and $top=1";
                            }
                            let incidentConfig = { ...configObj, url: incidentIdUrl, headers: headers };
                            httpntlm.get(incidentConfig, function success(error, response) {
                                // console.log('latest Case api error: ', error);
                                // console.log('latest Case api response: ', response);
                                let resp = (JSON.parse(response?.body))?.value;
                                if (Array.isArray(resp) && resp.length > 0) {
                                    respData['ticketNumber'] = resp[0].ticketnumber;
                                    respData['incidentId'] = resp[0].incidentid;
                                }
                                if (response?.statusCode == 200) {
                                    return res.status(200).send({
                                        'body': {
                                            data: encrypt_value(respData),
                                            error: null
                                        }
                                    });
                                } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                                    return res.status(500).send({
                                        'body': {
                                            data: null,
                                            error: 'Server Error'
                                        }
                                    });
                                } else if (error) {
                                    return res.status(500).send({
                                        'body': {
                                            data: null,
                                            error: 'Server Error'
                                        }
                                    });
                                }
                            });

                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        } else if (error) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        }

                    });
                }
            } else {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });

});

// app.post('/createCase', function (req, res, next) {
//     const caseCategories = [
//         { name: 'User Access Request', value: 755020000 },
//         { name: 'General Issues', value: 755020001 },
//         { name: 'Functional Change', value: 755020002 }
//     ];

//     // Decrypt and extract request data
//     let decryptedRqst;
//     try {
//         decryptedRqst = decrypt_value(req.body.rqstBody);
//     } catch (e) {
//         console.error('Failed to decrypt request body:', e);
//         return res.status(400).send({
//             body: {
//                 data: null,
//                 error: 'Invalid request data'
//             }
//         });
//     }

//     const {
//         title, contactId, firstname, lastname, email,
//         mobile, countrycode, description, caseType, assessmentUnit
//     } = decryptedRqst;

//     // Validate minimal required fields (optional but recommended)
//     if (!title || !contactId || !assessmentUnit || !caseType) {
//         return res.status(400).send({
//             body: {
//                 data: null,
//                 error: 'Missing required fields'
//             }
//         });
//     }

//     // Build the URL to check contact status
//     const urlContactStatus = `${baseUrl}v9.1/contacts?$filter=contactid eq '${contactId}'`;
//     const configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };

//     httpntlm.get(configContactStatus, function handleContactStatus(error, response) {
//         if (error) {
//             console.error('Contact status API error:', error);
//             return res.status(500).send({
//                 body: {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         }

//         if (![200, 201, 204].includes(response?.statusCode)) {
//             console.warn('Contact status API returned error status:', response?.statusCode);
//             return res.status(500).send({
//                 body: {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         }

//         let resp;
//         try {
//             resp = JSON.parse(response.body)?.value;
//         } catch (e) {
//             console.error('Failed to parse contact status response:', e);
//             return res.status(500).send({
//                 body: {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         }

//         if (!Array.isArray(resp) || resp.length === 0) {
//             return res.status(500).send({
//                 body: {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         }

//         // Check if assessment unit or contact is deactivated
//         if (resp[0]?.mde_AssessmentUnit?.statecode === 1 || resp[0]?.statecode === 1) {
//             return res.status(400).send({
//                 body: {
//                     data: null,
//                     error: 'The Associated Assessment Entity has deactivated'
//                 }
//             });
//         }

//         // Find case category value
//         const caseCategory = caseCategories.find(ele => ele.name === caseType)?.value;

//         if (caseCategory === undefined) {
//             return res.status(400).send({
//                 body: {
//                     data: null,
//                     error: 'Invalid case type'
//                 }
//             });
//         }

//         // Prepare request body for creating the incident
//         let rqstBody;

//         if (caseType === 'User Access Request') {
//             rqstBody = {
//                 title,
//                 "customerid_contact@odata.bind": `contacts(${contactId})`,
//                 description,
//                 mde_casecategory: caseCategory,
//                 mde_userrequestemailid: email,
//                 mde_userrequestlastname: lastname,
//                 mde_userrequestfirstname: firstname,
//                 mde_userrequestmobilenumber: mobile,
//                 mde_countrycode: countrycode,
//                 "mde_AssessmentUnit@odata.bind": `mde_assessmentunits(${assessmentUnit})`,
//                 mde_requestorigin: 755020000
//             };
//         } else {
//             rqstBody = {
//                 title,
//                 "customerid_contact@odata.bind": `contacts(${contactId})`,
//                 description,
//                 mde_casecategory: caseCategory,
//                 "mde_AssessmentUnit@odata.bind": `mde_assessmentunits(${assessmentUnit})`,
//                 mde_requestorigin: 755020000
//             };
//         }

//         // Create incident URL (POST without $filter)
//         const createIncidentUrl = `${baseUrl}v9.1/incidents`;
//         const createIncidentConfig = {
//             ...configObj,
//             url: createIncidentUrl,
//             body: JSON.stringify(rqstBody),
//             headers: headers
//         };

//         httpntlm.post(createIncidentConfig, function handleCreateIncident(error, response) {
//             if (error) {
//                 console.error('createCase API error:', error);
//                 return res.status(500).send({
//                     body: {
//                         data: null,
//                         error: 'Server Error'
//                     }
//                 });
//             }

//             if (response?.statusCode !== 204) {
//                 console.warn('createCase API unexpected status:', response?.statusCode);
//                 return res.status(500).send({
//                     body: {
//                         data: null,
//                         error: 'Server Error'
//                     }
//                 });
//             }

//             // Incident created successfully, now fetch the latest incident record for this assessmentUnit/contactId (and email when User Access Request)
//             let incidentFilter;

//             if (caseType === 'User Access Request') {
//                 const filter = `_mde_assessmententity_value eq '${assessmentUnit}' and _customerid_value eq '${contactId}' and mde_userrequestemailid eq '${email}'`;
//                 incidentFilter = `$filter=${encodeURIComponent(filter)}&$orderby=createdon desc&$top=1`;
//             } else {
//                 const filter = `_mde_assessmententity_value eq '${assessmentUnit}' and _customerid_value eq '${contactId}'`;
//                 incidentFilter = `$filter=${encodeURIComponent(filter)}&$orderby=createdon desc&$top=1`;
//             }

//             const incidentIdUrl = `${baseUrl}v9.1/incidents?${incidentFilter}`;
//             const incidentConfig = { ...configObj, url: incidentIdUrl, headers: headers };

//             httpntlm.get(incidentConfig, function handleGetIncident(error, response) {
//                 if (error) {
//                     console.error('latest Case API error:', error);
//                     return res.status(500).send({
//                         body: {
//                             data: null,
//                             error: 'Server Error'
//                         }
//                     });
//                 }

//                 if (![200, 201].includes(response?.statusCode)) {
//                     console.warn('latest Case API unexpected status:', response?.statusCode);
//                     return res.status(500).send({
//                         body: {
//                             data: null,
//                             error: 'Server Error'
//                         }
//                     });
//                 }

//                 let resp;
//                 try {
//                     resp = JSON.parse(response.body)?.value;
//                 } catch (e) {
//                     console.error('Failed to parse latest case response:', e);
//                     return res.status(500).send({
//                         body: {
//                             data: null,
//                             error: 'Server Error'
//                         }
//                     });
//                 }

//                 const respData = { isCaseCreated: true };

//                 if (Array.isArray(resp) && resp.length > 0) {
//                     respData.ticketNumber = resp[0].ticketnumber;
//                     respData.incidentId = resp[0].incidentid;
//                 }

//                 return res.status(200).send({
//                     body: {
//                         data: encrypt_value(respData),
//                         error: null
//                     }
//                 });
//             });
//         });
//     });
// });

app.post('/reopenCase', async function (req, res, next) {
    let reopenStatus = 755020000;
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let contactId = decryptedRqst.contactId;
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let incidentId = decryptedRqst.incidentId;

    //check incidentid

    let uri = baseUrl + `v9.1/incidents?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and incidentid eq ${incidentId} and $orderby=createdon desc`

    let cfg = { ...configObj, url: uri, headers: headersOdata };
    let incRes = await httpntlmGetAsync(cfg);
    let incResFound = incRes?.statusCode === 200;

    if (!incResFound || !incidentId) {
        return res.status(403).send({
            'body': {
                data: null,
                error: 'Incident not found'
            }
        });
    }

    let errorData = {};
    let rqstBody = { "customerid_contact@odata.bind": "contacts(" + contactId + ")", "mde_AssessmentUnit@odata.bind": "mde_assessmentunits(" + assessmentUnit + ")", statuscode: reopenStatus };

    let url = baseUrl + "v9.1/incidents(" + incidentId + ")";
    let config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };

    httpntlm.patch(config, function success(error, response) {
        //console.log('reopen Case api error: ', error);
        //console.log('reopen Case api response: ', response);
        let respData = {}
        if (response?.statusCode == 200 || response?.statusCode == 204) {
            respData['isCaseReopened'] = true;
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });

        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/fetchAllCases', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let contactid = decryptedRqst.contactguid;
    let assessment = decryptedRqst.assessmentunitguid;
    let caseCategories = [
        { name: 'User Access Request', value: 755020000 },
        { name: 'General Issues', value: 755020001 },
        { name: 'Functional Change', value: 755020002 }
    ];
    let statusOfTheCases = [
        { name: 'In Progress', value: 1 },
        { name: 'Rejected', value: 2 },
        { name: 'Waiting for Details', value: 3 },
        { name: 'Pending', value: 4 },
        { name: 'Resolved', value: 100000000 },
        { name: 'New', value: 100000001 },
        { name: 'Reopened', value: 755020000 },
        { name: 'Closed', value: 755020001 },
        { name: 'Resolved', value: 5 },
        { name: 'Approved', value: 755020002 }
    ];
    let errorData = {};
    let url = baseUrl + "v9.1/incidents?$filter=_mde_assessmentunit_value eq " + assessment + " and _customerid_value eq " + contactid + "&$orderby=createdon desc";
    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {
        //console.log('fetchAllCases api error: ', error);
        //console.log('fetchAllCases api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;

            let caseList = [];
            resp?.forEach(ele => {
                let status;
                statusOfTheCases.forEach(stat => {
                    if (ele?.statuscode == stat?.value) {
                        status = stat.name;
                    }
                });
                let caseCategory;
                caseCategories.forEach(caseCat => {
                    if (caseCat?.value == ele?.mde_casecategory) {
                        caseCategory = caseCat.name;
                    }
                });
                caseList.push({
                    incidentId: ele?.incidentid,
                    ticketNumber: ele?.ticketnumber,
                    status: status,
                    description: ele?.description,
                    createdon: ((new Date(ele?.createdon)).getDate() + '-' + ((new Date(ele?.createdon)).getMonth() + 1) + '-' + (new Date(ele?.createdon)).getFullYear()),
                    modifiedon: ((new Date(ele?.modifiedon)).getDate() + '-' + ((new Date(ele?.modifiedon)).getMonth() + 1) + '-' + (new Date(ele?.modifiedon)).getFullYear()),
                    title: ele?.title,
                    requestUserName: ele?.mde_userrequestfirstname + " " + ele?.mde_userrequestlastname,
                    caseType: caseCategory
                });
            });
            let respData = {
                cases: caseList
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/fetchCaseDetails', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let contactid = decryptedRqst.contactguid;
    let assessment = decryptedRqst.assessmentunitguid;
    let incidentId = decryptedRqst.incidentId;
    let caseType = decryptedRqst.caseType;
    let errorData = {};
    let url = baseUrl + "v9.1/incidents?$filter=_mde_assessmentunit_value eq " + assessment + " and _customerid_value eq " + contactid + " and incidentid eq " + incidentId;
    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {
        //console.log('fetchCaseDetails api error: ', error);
        //console.log('fetchCaseDetails api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let caseDetails = {};
            if (resp?.length > 0) {
                let ele = resp[0];
                caseDetails['ticketNumber'] = ele?.ticketnumber;
                caseDetails['resolutionComment'] = ele?.mde_resolution;
                caseDetails['title'] = ele?.title;
                caseDetails['caseType'] = caseType;
                if (caseType == 'User Access Request') {
                    caseDetails['firstName'] = ele?.mde_userrequestfirstname,
                        caseDetails['lastName'] = ele?.mde_userrequestlastname,
                        caseDetails['emailId'] = ele?.mde_userrequestemailid,
                        caseDetails['countryCode'] = ele?.mde_countrycode,
                        caseDetails['contactNumber'] = ele?.mde_userrequestmobilenumber
                } else {
                    caseDetails['description'] = ele?.description
                }
            }
            let respData = {
                caseDetails: caseDetails
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/checkIfUserRequestExists', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let contactId = decryptedRqst.contactId;
    let email = decryptedRqst.email;
    let errorData = {};
    let assessmentUnitValue = req.user?.assessmentUnitValue;
    // url = baseUrl + "v9.1/incidents?$filter=mde_userrequestemailid eq '" + email + "'&$orderby=createdon desc&$top=1";
    url = baseUrl + "v9.1/incidents?$filter=_mde_assessmententity_value eq " + assessmentUnitValue + "and mde_userrequestemailid eq '" + email + "'&$orderby=createdon desc&$top=1"

    // url = baseUrl + "v9.1/incidents?$filter=_customerid_value eq " + contactId + " and mde_userrequestemailid eq '" + email + "'&$orderby=createdon desc&$top=1";
    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = {}
            if (resp?.length > 0) {
                if (resp[0]?.mde_userrequestemailid == email) {
                    respData = { isUserAccessRequestExist: true };
                    return res.status(200).send({
                        'body': {
                            data: encrypt_value(respData),
                            error: null
                        }
                    });
                } else {
                    respData = {
                        isUserAccessRequestExist: false,
                    }
                    return res.status(200).send({
                        'body': {
                            data: encrypt_value(respData),
                            error: null
                        }
                    });
                }
            } else {
                respData = {
                    isUserAccessRequestExist: false
                }
                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });

        }
    });
});
app.post('/checkIfContactExists', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let userId = decryptedRqst.userId;
    let errorData = {};
    let url = baseUrl + "v9.1/contacts?$filter=emailaddress1 eq '" + userId + "'";
    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {
        //console.log('checkIfContactExists api error: ', error);
        //console.log('checkIfContactExists api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = {}
            if (resp?.length > 0) {
                if (resp[0]?.mde_AssessmentUnit?.statecode == 1 || resp[0]?.statecode == 1) {
                    respData = { isActivate: false, isContactExist: true };
                    return res.status(200).send({
                        'body': {
                            data: encrypt_value(respData),
                            error: null
                        }
                    });
                } else {
                    respData = {
                        isActivate: true,
                        isContactExist: true,
                        contactguid: resp[0].contactid
                    }
                    return res.status(200).send({
                        'body': {
                            data: encrypt_value(respData),
                            error: null
                        }
                    });
                }
            } else {
                respData = {
                    isContactExist: false
                }
                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/getUserProfile', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let contactId = decryptedRqst.contactId;
    if (req.user.contactId !== contactId) {
        return res.status(403).send({
            'body': {
                data: null,
                error: 'Access denied'
            }
        });
    }
    let errorData = {};
    let url = baseUrl + "v9.1/contacts?$select=contactid,mde_contactid,mde_password,emailaddress1,fullname,mobilephone,mde_countrycode,mde_role,mde_emiratesid,firstname,lastname,statecode,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode)&$filter=mde_contactid eq '" + contactId + "'";
    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {
        //console.log('getUserProfile api error: ', error);
        //console.log('getUserProfile api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            let countrycode = resp[0]?.mde_countrycode?.replace('+', '');
            let respData = {
                isActivate: true,
                firstname: resp[0]?.firstname,
                lastname: resp[0]?.lastname,
                email: resp[0]?.emailaddress1,
                fullname: resp[0]?.fullname,
                mobilephone: resp[0]?.mobilephone,
                countrycode: countrycode,
                emiratesId: resp[0]?.mde_emiratesid,
                assessmentUnit: {
                    name: resp[0]?.mde_AssessmentUnit.name,
                    value: resp[0]?._mde_assessmentunit_value
                }
            };
            if (resp[0]?.mde_AssessmentUnit?.statecode == 1 || resp[0]?.statecode == 1) {
                respData.isActivate = false;
                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else {
                respData.isActivate = true;
                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            }

        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Internal Server Error'
                }
            });
        }
    });
});

app.post('/getNewUserDetails', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let cguid = decryptedRqst.contactguid;
    let ifSetPswrd = decryptedRqst.ifSetPswrd;
    let ivAuth;
    let errorData = {};
    if (decryptedRqst.auth) {
        ivAuth = decryptedRqst.auth;
    }

    let contactguid = ifSetPswrd ? decrypt_value(cguid) : decrypt_guid(cguid, ivAuth);

    let url = baseUrl + "v9.1/contacts?$select=contactid,mde_contactid,mde_password,emailaddress1,fullname,mobilephone,mde_countrycode,mde_role,mde_emiratesid,firstname,lastname,statecode,_mde_assessmentunit_value,mde_isthecontactregistered,mde_otpvalue,mde_isotpsent,mde_resendotpcount,mde_wrongotpcount,mde_otpsenttime&$expand=mde_AssessmentUnit($select=name,statecode)&$filter=contactid eq " + contactguid;
    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {
        //console.log('getNewUserDetails api error: ', error);
        //console.log('getNewUserDetails api response: ', response);
        if (response?.headers.statusCode == 200 || response?.headers.statusCode !== 204) {
            let resp = (JSON.parse(response?.body))?.value;

            if (resp?.length > 0) {
                let countrycode = resp[0]?.mde_countrycode?.replace('+', '');
                let respData = {
                    isActivate: true,
                    firstname: resp[0]?.firstname,
                    lastname: resp[0]?.lastname,
                    email: resp[0]?.emailaddress1,
                    fullname: resp[0]?.fullname,
                    mobilephone: resp[0]?.mobilephone,
                    countrycode: countrycode,
                    emiratesId: resp[0]?.mde_emiratesid,
                    assessmentUnit: {
                        name: resp[0]?.mde_AssessmentUnit?.name,
                        value: resp[0]?._mde_assessmentunit_value
                    },
                    isAlreadyRegistered: resp[0]?.mde_isthecontactregistered,
                    otpValue: resp[0]?.mde_otpvalue,
                    isOtpSent: resp[0]?.mde_isotpsent,
                    resendotpcount: resp[0]?.mde_resendotpcount,
                    wrongotpcount: resp[0]?.mde_wrongotpcount,
                    otpSentTime: resp[0]?.mde_otpsenttime
                };
                if (resp[0]?.mde_AssessmentUnit?.statecode == 1 || resp[0]?.statecode == 1) {
                    respData.isActivate = false;
                    return res.status(200).send({
                        'body': {
                            data: encrypt_value(respData),
                            error: null
                        }
                    });
                } else {
                    respData.isActivate = true;
                    return res.status(200).send({
                        'body': {
                            data: encrypt_value(respData),
                            error: null
                        }
                    });
                }
            }
        } else {
            let errorData;
            errorData.errMsg = 'Server Error';
            return res.status(response?.headers.statusCode).send({
                'body': {
                    data: null,
                    error: errorData
                }
            });
        }
    });
});

app.post('/fetchQuestionnaireList', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let isProgressTracker = decryptedRqst.isProgressTracker;
    let urlContactStatus = baseUrl + "v9.1/contacts?$filter=contactid eq " + decryptedRqst.contactguid;
    let configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };
    let errorData = {};
    httpntlm.get(configContactStatus, function success(error, response) {
        // console.log('checkIfContactActivated api error: ', error);
        //console.log('checkIfContactActivated api response: ', response);

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            if (resp?.length > 0) {
                if (resp[0]?.statecode == 1) {
                    errorMsg = 'The Assossicated Assessment Entity has deactivated';
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: errorMsg
                        }
                    });
                } else {
                    let questionnaireStatus = [];
                    if (isProgressTracker) {
                        questionnaireStatus = [{ name: 'Draft', value: 755020000 }, { name: 'Submitted', value: 755020001 },
                        { name: 'Approved', value: 755020002 }, { name: 'Rejected', value: 755020013 }];
                    } else {
                        questionnaireStatus = [{ name: 'Draft', value: 755020000 }];
                    }
                    let url = baseUrl + "v9.1/mde_questionaireaccountses?$select=_mde_questionaire_value,mde_name,_mde_assessmentunit_value,mde_questionaireaccountsid,mde_progress,mde_targetdate,mde_questionairestatus&$expand=mde_Questionaire($select=mde_name,mde_targetdate,mde_questionareid),mde_AssessmentUnit($select=name,statecode)&$filter=_mde_assessmentunit_value eq " + assessmentUnit;
                    let config = { ...configObj, url: url, headers: headersOdata };

                    httpntlm.get(config, function success(error, response) {
                        // console.log('fetchQuestionnaireList api error: ', error);
                        // console.log('fetchQuestionnaireList api response: ', response);
                        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
                            let resp = (JSON.parse(response?.body))?.value;
                            let questionnaireList = [];
                            let deactivateUnit = false;
                            resp?.forEach(ele => {
                                if (ele?.mde_AssessmentUnit?.statecode == 1) {
                                    deactivateUnit = true;
                                } else {
                                    if (ele?._mde_questionaire_value) {
                                        questionnaireStatus.forEach(eachStatus => {
                                            if (ele?.mde_questionairestatus == eachStatus?.value) {
                                                let eachQues = {
                                                    questionnaireName: ele?.mde_Questionaire?.mde_name,
                                                    questionnaireId: ele?.mde_Questionaire?.mde_questionareid,
                                                    questionnaireMdeValue: ele?._mde_questionaire_value,
                                                    questionnaireProgress: ele?.mde_progress ? ele.mde_progress : 0,
                                                    questionnaireStatus: eachStatus.name,
                                                    targetDate: ele?.mde_targetdate,
                                                    assessmentUnit: {
                                                        name: ele?.mde_AssessmentUnit?.name,
                                                        value: ele?._mde_assessmentunit_value
                                                    },
                                                    questionnaireAccountGuid: ele?.mde_questionaireaccountsid
                                                };
                                                // if(isProgressTracker) {
                                                questionnaireList.push(eachQues);
                                                // } else {
                                                //     if(ele?.mde_Questionaire?.mde_targetdate) {
                                                //         //console.log('todayDate: ', todayDateFinal, typeof(todayDateFinal));
                                                //         let tDate = Date.parse(ele?.mde_Questionaire?.mde_targetdate);
                                                //         //console.log('targetDate: ', tDate, typeof(tDate));
                                                //         if(tDate >= todayDateFinal) {
                                                //             questionnaireList.push(eachQues);
                                                //         }
                                                //     } else {
                                                //         questionnaireList.push(eachQues);
                                                //     }
                                                // }

                                            }
                                        });
                                    }
                                }
                            });
                            let respData = {
                                questionnaires: questionnaireList
                            };

                            if (deactivateUnit) {
                                let errorMsg = 'The Assossicated Assessment Entity has deactivated';
                                return res.status(500).send({
                                    'body': {
                                        data: null,
                                        error: errorMsg
                                    }
                                });
                            } else {
                                return res.status(200).send({
                                    'body': {
                                        data: encrypt_value(respData),
                                        error: null
                                    }
                                });
                            }

                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        } else if (error) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        }
                    });
                }
            } else {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });


});

app.post('/fetchProgressTrackerQuestionnaireList', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let assessmentUnit = decryptedRqst.assessmentUnit;

    let urlContactStatus = baseUrl + "v9.1/contacts?$filter=contactid eq " + decryptedRqst.contactguid;
    let configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };
    let errorData = {};

    httpntlm.get(configContactStatus, function success(error, response) {
        //console.log('checkIfContactActivated api error: ', error);
        //console.log('checkIfContactActivated api response: ', response);

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            if (resp?.length > 0) {
                if (resp[0]?.statecode == 1) {
                    errorMsg = 'The Assossicated Assessment Entity has deactivated';
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: errorMsg
                        }
                    });
                } else {
                    let questionStatus = [{ name: 'Draft', value: 755020000 }, { name: 'Submitted', value: 755020001 },
                    { name: 'Approved', value: 755020002 }, { name: 'Rejected', value: 755020003 }, { name: 'Maker Submitted', value: 755020004 },
                    { name: 'Checker Rejected', value: 755020005 }];
                    let draftStatus = '755020000'; let makerSubmitted = '755020004'; let checkerRejected = '755020005';
                    let url = baseUrl + "v9.1/mde_questionaireaccountses?$select=_mde_questionaire_value,mde_name,_mde_assessmentunit_value,mde_questionaireaccountsid,mde_progress,mde_targetdate,mde_questionairestatus&$expand=mde_Questionaire($select=mde_name,mde_targetdate,mde_questionareid),mde_AssessmentUnit($select=name,statecode)&$filter=_mde_assessmentunit_value eq " + assessmentUnit;
                    let config = { ...configObj, url: url, headers: headersOdata };

                    httpntlm.get(config, function success(error, response) {
                        //console.log('fetchProgressTrackerQuestionnaireList api error: ', error);
                        //console.log('fetchProgressTrackerQuestionnaireList api response: ', response);
                        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
                            let resp = (JSON.parse(response?.body))?.value;
                            let questionnaireList = [];
                            let deactivateUnit = false;
                            resp?.forEach(ele => {
                                let questionnaireStatus;
                                if (ele?.mde_AssessmentUnit?.statecode == 1) {
                                    deactivateUnit = true;
                                } else {
                                    if (ele?.mde_questionairestatus == draftStatus || ele?.mde_questionairestatus == makerSubmitted ||
                                        ele?.mde_questionairestatus == checkerRejected) {
                                        questionStatus.forEach(stat => {
                                            if (stat?.value == ele?.mde_questionairestatus) {
                                                questionnaireStatus = stat.name;
                                            }
                                        });
                                        questionnaireList.push({
                                            questionnaireName: ele?.mde_Questionaire?.mde_name,
                                            questionnaireId: ele?.mde_Questionaire?.mde_questionareid,
                                            questionnaireMdeValue: ele?._mde_questionaire_value,
                                            questionnaireProgress: ele?.mde_progress ? ele.mde_progress : 0,
                                            questionnaireStatus: questionnaireStatus,
                                            targetDate: ele?.mde_targetdate,
                                            assessmentUnit: {
                                                name: ele?.mde_AssessmentUnit?.name,
                                                value: ele?._mde_assessmentunit_value
                                            },
                                            questionnaireAccountGuid: ele?.mde_questionaireaccountsid,
                                        });
                                    }
                                }

                            });
                            let respData = {
                                questionnaires: questionnaireList
                            };
                            if (deactivateUnit) {
                                let errorMsg = 'The Assossicated Assessment Entity has deactivated';
                                return res.status(500).send({
                                    'body': {
                                        data: null,
                                        error: errorMsg
                                    }
                                });
                            } else {
                                return res.status(200).send({
                                    'body': {
                                        data: encrypt_value(respData),
                                        error: null
                                    }
                                });
                            }
                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        } else if (error) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        }
                    });
                }
            } else {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });

});

app.post('/fetchReviewQuestionnaireList', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let errorData = {};

    let urlContactStatus = baseUrl + "v9.1/contacts?$filter=contactid eq " + decryptedRqst.contactguid;
    let configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };

    httpntlm.get(configContactStatus, function success(error, response) {
        //console.log('checkIfContactActivated api error: ', error);
        //console.log('checkIfContactActivated api response: ', response);

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            if (resp?.length > 0) {
                if (resp[0]?.statecode == 1) {
                    errorMsg = 'The Assossicated Assessment Entity has deactivated';
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: errorMsg
                        }
                    });
                } else {
                    let makerSubmitStatus = '755020004';
                    let url = baseUrl + "v9.1/mde_questionaireaccountses?$select=_mde_questionaire_value,mde_name,_mde_assessmentunit_value,mde_questionaireaccountsid,mde_progress,mde_targetdate,mde_questionairestatus&$expand=mde_Questionaire($select=mde_name,mde_targetdate,mde_questionareid),mde_AssessmentUnit($select=name,statecode)&$filter=_mde_assessmentunit_value eq " + assessmentUnit;
                    let config = { ...configObj, url: url, headers: headersOdata };

                    httpntlm.get(config, function success(error, response) {
                        //console.log('fetchReviewQuestionnaireList api error: ', error);
                        //console.log('fetchReviewQuestionnaireList api response: ', response);
                        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
                            let resp = (JSON.parse(response?.body))?.value;
                            let questionnaireList = [];
                            resp?.forEach(ele => {
                                if (ele?.mde_AssessmentUnit?.statecode != 1 && ele?.mde_questionairestatus == makerSubmitStatus) {
                                    questionnaireList.push({
                                        questionnaireName: ele?.mde_Questionaire?.mde_name,
                                        questionnaireId: ele?.mde_Questionaire?.mde_questionareid,
                                        questionnaireMdeValue: ele?._mde_questionaire_value,
                                        questionnaireProgress: null,
                                        targetDate: ele?.mde_targetdate,
                                        assessmentUnit: {
                                            name: ele?.mde_AssessmentUnit?.name,
                                            value: ele?._mde_assessmentunit_value
                                        },
                                        questionnaireAccountGuid: ele?.mde_questionaireaccountsid,
                                    });
                                }
                            });
                            let respData = {
                                questionnaires: questionnaireList
                            };

                            return res.status(200).send({
                                'body': {
                                    data: encrypt_value(respData),
                                    error: null
                                }
                            });
                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        } else if (error) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        }
                    });
                }
            } else {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });
});

app.post('/fetchSubmittedQuestionnaires', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let urlContactStatus = baseUrl + "v9.1/contacts?$filter=contactid eq " + decryptedRqst.contactguid;
    let configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };
    let errorData = {};

    httpntlm.get(configContactStatus, function success(error, response) {
        //console.log('checkIfContactActivated api error: ', error);
        //console.log('checkIfContactActivated api response: ', response);

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            if (resp?.length > 0) {
                if (resp[0]?.statecode == 1) {
                    errorMsg = 'The Assossicated Assessment Entity has deactivated';
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: errorMsg
                        }
                    });
                } else {
                    let submitStatus = '755020001'; let rejectStatus = '755020003'; let approveStatus = '755020002'; let closedStatus = '755020007';
                    let rejectedByInspector = '755020013';
                    let InternalReview = '755020011';
                    let complete = '755020008';
                    let reviewComplete = '755020006';
                    let terminated = '755020010';
                    let makerSubmittedStatus = '755020004'; let checkerRejectedStatus = '755020005';
                    let questionStatus = [{ name: 'Draft', value: 755020000 }, { name: 'Submitted', value: 755020001 },
                    { name: 'Approved', value: 755020002 }, { name: 'Submitted', value: 755020003 }, { name: 'Maker Submitted', value: 755020004 },
                    { name: 'Checker Rejected', value: 755020005 }, { name: 'Assessment Closed', value: 755020007 }, { name: 'Submitted', value: 755020011 }, { name: 'Rejected', value: 755020013 }, { name: 'Submitted', value: 755020011 }, { name: 'Submitted', value: 755020008 }, { name: 'Submitted', value: 755020006 }, { name: 'Terminated', value: 755020010 }];
                    let url = baseUrl + "v9.1/mde_questionaireaccountses?$select=_mde_questionaire_value,_mde_assessmentunit_value,mde_questionaireaccountsid,mde_progress,mde_targetdate,mde_questionairestatus,modifiedon&$expand=mde_Questionaire($select=mde_name,mde_targetdate,mde_questionareid,mde_assessmentratingpreview),mde_AssessmentUnit($select=name,statecode)&$filter=_mde_assessmentunit_value eq " + assessmentUnit;
                    let config = { ...configObj, url: url, headers: headersOdata };

                    httpntlm.get(config, function success(error, response) {
                        //console.log('fetchSubmittedQuestionnaires api error: ', error);
                        //console.log('fetchSubmittedQuestionnaires api response: ', response);

                        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
                            let resp = (JSON.parse(response?.body))?.value;
                            let questionnaireList = [];
                            let deactivateUnit = false;
                            //console.log("First assessment:", resp[0]);
                            resp?.forEach(ele => {
                                let questionnaireStatus;
                                if (ele?.mde_AssessmentUnit?.statecode == 1) {
                                    deactivateUnit = true;
                                } else {
                                    if (ele?.mde_questionairestatus == submitStatus || ele?.mde_questionairestatus == rejectStatus ||
                                        ele?.mde_questionairestatus == approveStatus || ele?.mde_questionairestatus == closedStatus
                                        || ele?.mde_questionairestatus == makerSubmittedStatus || ele?.mde_questionairestatus == checkerRejectedStatus || ele?.mde_questionairestatus == rejectedByInspector || ele?.mde_questionairestatus == InternalReview || ele?.mde_questionairestatus == complete || ele?.mde_questionairestatus == reviewComplete || ele?.mde_questionairestatus == terminated) {
                                        questionStatus.forEach(stat => {
                                            if (stat?.value == ele?.mde_questionairestatus) {
                                                questionnaireStatus = stat.name;
                                            }
                                        });
                                        questionnaireList.push({
                                            questionnaireName: ele?.mde_Questionaire?.mde_name,
                                            status: ele?.mde_questionairestatus,
                                            questionnaireId: ele?.mde_Questionaire?.mde_questionareid,
                                            assessmentratingpreview: ele?.mde_Questionaire?.mde_assessmentratingpreview,
                                            questionnaireMdeValue: ele?._mde_questionaire_value,
                                            questionnaireProgress: ele?.mde_progress ? ele.mde_progress : 0,
                                            questionnaireStatus: questionnaireStatus,
                                            targetDate: ele?.mde_targetdate,
                                            submittedOn: ((new Date(ele?.modifiedon)).getDate() + '-' + ((new Date(ele?.modifiedon)).getMonth() + 1) + '-' + (new Date(ele?.modifiedon)).getFullYear()),
                                            assessmentUnit: {
                                                name: ele?.mde_AssessmentUnit?.name,
                                                value: ele?._mde_assessmentunit_value
                                            },
                                            questionnaireAccountGuid: ele?.mde_questionaireaccountsid
                                        });
                                    }
                                }
                            });
                            let respData = {
                                questionnaires: questionnaireList
                            };
                            if (deactivateUnit) {
                                let errorMsg = 'The Assossicated Assessment Entity has deactivated';
                                return res.status(500).send({
                                    'body': {
                                        data: null,
                                        error: errorMsg
                                    }
                                });
                            } else {
                                console.log(respData);
                                return res.status(200).send({
                                    'body': {
                                        data: encrypt_value(respData),
                                        error: null
                                    }
                                });
                            }
                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        } else if (error) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        }
                    });
                }
            } else {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });

});

app.post('/fetchQuestionnaireRatings', function (req, res, next) {

    let decryptedRqst;
    try {
        decryptedRqst = decrypt_value(req.body.rqstBody);
    } catch (err) {
        console.error('[ERROR] Failed to decrypt request body:', err);
        return res.status(400).send({
            body: {
                data: null,
                error: 'Invalid encrypted request body'
            }
        });
    }

    let assessmentUnit = decryptedRqst.assessmentUnit;
    let assessmentAccount = decryptedRqst.assessmentAccountGuid;

    // console.log(`[DEBUG] assessmentUnit: ${assessmentUnit}, assessmentAccount: ${assessmentAccount}`);

    let errorData = {};
    // let url = baseUrl + `v9.1/mde_assessmentscoreses?$select=mde_assessmentscoresid,mde_name,createdon&$expand=mde_AssessmentAccounts($select=mde_questionaireaccountsid)&$filter=(_mde_assessmentaccounts_value eq + ${assessmentAccount}) and (mde_AssessmentAccounts/_mde_assessmentunit_value eq ${assessmentUnit})&$orderby=mde_name asc`;
    // let url = baseUrl + "v9.1/mde_assessmentscoreses?$filter=_mde_assessmentaccounts_value eq " + assessmentAccount;
    let url = baseUrl + "v9.1/mde_questionaireaccountses?$select=mde_progress,mde_assessmentoutcome&$filter=mde_questionaireaccountsid eq " + assessmentAccount + " and _mde_assessmentunit_value eq " + assessmentUnit;
    // console.log('[DEBUG] Constructed URL:', url);

    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {
        if (error) {
            console.error('[ERROR] httpntlm.get error:', error);
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

        console.log('[DEBUG] httpntlm.get response statusCode:', response?.statusCode);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp;
            try {
                resp = (JSON.parse(response?.body))?.value;
                // console.log('[DEBUG] Parsed response body value:', resp);
            } catch (err) {
                console.error('[ERROR] Failed to parse response body:', err);
                return res.status(500).send({
                    body: {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }

            let respData = {};
            let arr = [];

            if (resp && resp.length > 0) {
                const RESIDUAL_IMPACT_MASTER = [
                    { key: 1, value: "Low" },
                    { key: 2, value: "Medium Low" },
                    { key: 3, value: "Medium" },
                    { key: 4, value: "Medium High" },
                    { key: 5, value: "High" }
                ];

                const RESIDUAL_LIKELIHOOD_MASTER = [
                    { key: 1, value: "Unlikely" },
                    { key: 2, value: "Less Likely" },
                    { key: 3, value: "Probable" },
                    { key: 4, value: "Likely" },
                    { key: 5, value: "Very Likely" }
                ];
                const ASSESSMENT_OUTCOME = [
                    { key: 755020000, value: "Compliant" },
                    { key: 755020001, value: "Non Complaint" },
                    { key: 755020002, value: "Partially Complaint" },
                    { key: 755020003, value: "Largely Complaint" },
                    { key: 755020004, value: "Not Applicable" }
                ];

                resp.forEach((ele, index) => {
                    console.log(ele)
                    const value = {
                        CumulativeInherentRiskRating: ele?.mde_cumulativeinherentriskrating,
                        CumulativeControlEffectivenessRating: ele?.mde_cumulativecontroleffectivenessrating,
                        FinalResidualImpactRating: ele?.mde_finalresidualimpactrating,
                        FinalResidualLikelihoodRating: ele?.mde_finalresiduallikelihoodrating,
                        ResidualImpactRating: RESIDUAL_IMPACT_MASTER.filter(item => item.key == ele?.mde_residualimpactrating).map(item => item?.value)[0],
                        ResidualLikelihoodRating: RESIDUAL_LIKELIHOOD_MASTER.filter(item => item.key == ele?.mde_residuallikelihoodrating).map(item => item?.value)[0],
                        AssessmentOutcome: ASSESSMENT_OUTCOME.filter(item => item.key == ele?.mde_assessmentoutcome).map(item => item?.value)[0],

                    };
                    // console.log(`[DEBUG] Processed element ${index}:`, value);
                    if (value) {
                        arr.push(value);
                    }
                });
            } else {
                console.log('[DEBUG] Response value array is empty or undefined');
            }

            respData["assessmentRatings"] = arr;
            // console.log('[DEBUG] Response Data to send:', respData);

            return res.status(200).send({
                body: {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if ([400, 401, 403, 500].includes(response?.statusCode)) {
            console.warn('[WARN] Received error statusCode:', response?.statusCode);
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else {
            console.warn('[WARN] Unhandled statusCode:', response?.statusCode);
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});
// app.post('/fetchActionPlans', function (req, res, next) {
//     let decryptedRqst = decrypt_value(req?.body?.rqstBody);
//     let assessmentUnit = decryptedRqst?.assessmentUnitGuid;
//     let isRejected = decryptedRqst?.isRejected ? true : false;
//     let isInProgress = decryptedRqst?.isPending ? true : false;
//     let isHistorical = decryptedRqst?.isHistorical ? true : false;
//     let status;
//     let errorData = {};
//     ACTION_PLAN_ITEM_STATUSES = [
//         { value: 755020000, name: "Draft" },
//         { value: 755020001, name: "In Progress" },
//         { value: 755020002, name: "Under Review" },
//         { value: 755020003, name: "Rejected" },
//         { value: 755020004, name: "Closed" },
//         { value: 755020005, name: "Overdue" },
//         { value: 755020006, name: "Terminated" },
//         { value: 755020007, name: "Pending" },
//         { value: 755020009, name: "Submitted" },
//         { value: 755020010, name: "Warning 1" },
//         { value: 755020011, name: "Warning 2" },
//         { value: 755020012, name: "Warning 3" },
//         { value: 755020013, name: "Suspension" },
//         { value: 755020014, name: "strike off" },
//     ];

//     // let url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}`;
//     // let url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=mde_Questionaire($select=mde_name),mde_AssessmentUnit($select=name)
//     // `;
//     const actionPlanExpand = `mde_Questionaire($select=mde_name),mde_AssessmentAccount($select=mde_name,mde_questionairestatus),mde_AssessmentUnit($select=name)`;
//     let url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq $        {assessmentUnit}&$expand=${actionPlanExpand}`;
//     if (isHistorical || isInProgress || isRejected) {
//         if (isInProgress) {
//             status = ACTION_PLAN_ITEM_STATUSES.filter(item => (item.name == "Pending" || item.name == "In Progress" || item.name == "Warning 1" || item.name == "Warning 2" || item.name == "Warning 3" || item.name == "Suspension" || item.name == "strike off"))
//                 .map(x => `'${x?.value}'`);
//             url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and 
//             Microsoft.Dynamics.CRM.In(PropertyName=@p1,PropertyValues=@p2)&@p1='mde_actionplanstatus'&@p2=[${status}]&$expand=${actionPlanExpand}`
//         }
//         else if (isRejected) {
//             status = ACTION_PLAN_ITEM_STATUSES.filter(item => item.name == "Rejected")[0]?.value;
//             // url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and mde_actionplanstatus eq ${status}&$expand=mde_Questionaire($select=mde_name),mde_AssessmentUnit($select=name)`
//             url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and mde_actionplanstatus eq ${status}&$expand=${actionPlanExpand}`
//         }
//         else if (isHistorical) {
//             // status = ACTION_PLAN_ITEM_STATUSES.filter(item => item.name == "Pending")[0]?.value;
//             // url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and mde_actionplanstatus ne ${status}`
//             // url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=mde_Questionaire($select=mde_name),mde_AssessmentUnit($select=name)`;
//             url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=${actionPlanExpand}`;
//         }
//     }
//     let config = { ...configObj, url: url, headers: headersOdata };

//     httpntlm.get(config, function success(error, response) {

//         if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
//             let resp = (JSON.parse(response?.body))?.value;
//             let respData = {};
//             let arr = [];
//             if (resp && resp?.length > 0) {

//                 resp?.forEach((ele) => {
//                     let value = {
//                         actionPlanId: ele?.mde_actionplanid,
//                         actionId: ele?.mde_actionid,
//                         actionPlanName: ele?.mde_name,
//                         assessmentName: ele?.mde_Questionaire?.mde_name,
//                         assessmentAccountId: ele?._mde_assessmentaccount_value,
//                         assessmentAccountName: ele?.mde_AssessmentAccount?.mde_name,
//                         assessmentStatus: ele?.mde_AssessmentAccount?.mde_questionairestatus,
//                         assessmentUnitName: ele?.mde_AssessmentUnit?.name,
//                         assessmentNameArabic: ele?.mde_Questionaire?.mde_name,
//                         startDate: ele?.createdon,
//                         endDate: ele?.mde_actionplantargetdate,
//                         actionPlanNameArabic: ele?.mde_actionplannamearabic,
//                         actionPlanDescription: ele?.mde_actionplandescription,
//                         actionPlanDescriptionArabic: ele?.mde_actionplandescriptionarabic,
//                         actionPlanStatus: ACTION_PLAN_ITEM_STATUSES.filter(item => item?.value == ele?.mde_actionplanstatus)[0]?.name
//                     }
//                     if (value) {
//                         arr.push(value);
//                     }
//                 })
//             }
//             respData["actionPlans"] = arr;
//             return res.status(200).send({
//                 'body': {
//                     data: encrypt_value(respData),
//                     error: null
//                 }
//             });
//         } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
//             return res.status(500).send({
//                 'body': {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         } else if (error) {
//             return res.status(500).send({
//                 'body': {
//                     data: null,
//                     // error: 'Server Error'
//                     error: error
//                 }
//             });
//             //return error;
//         }
//     });

// });

// app.post('/fetchActionPlans', async function (req, res, next) {
//     let decryptedRqst = decrypt_value(req?.body?.rqstBody);
//     let assessmentUnit = decryptedRqst?.assessmentUnitGuid;
//     let isRejected = decryptedRqst?.isRejected ? true : false;
//     let isInProgress = decryptedRqst?.isPending ? true : false;
//     let isHistorical = decryptedRqst?.isHistorical ? true : false;
//     let status;
//     let pendingPlanIds = null; // null = lookup not done / failed -> do not filter
//     let errorData = {};
//     // ACTION_PLAN_ITEM_STATUSES = [
//     //     { value: 755020000, name: "Draft" },
//     //     { value: 755020001, name: "In Progress" },
//     //     { value: 755020002, name: "Under Review" },
//     //     { value: 755020003, name: "Rejected" },
//     //     { value: 755020004, name: "Closed" },
//     //     { value: 755020005, name: "Overdue" },
//     //     { value: 755020006, name: "Terminated" },
//     //     { value: 755020007, name: "Pending" },
//     //     { value: 755020009, name: "Submitted" },
//     //     { value: 755020010, name: "Warning 1" },
//     //     { value: 755020011, name: "Warning 2" },
//     //     { value: 755020012, name: "Warning 3" },
//     //     { value: 755020013, name: "Suspension" },
//     //     { value: 755020014, name: "strike off" },
//     // ];

//     // let url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}`;
//     // let url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=mde_Questionaire($select=mde_name),mde_AssessmentUnit($select=name)
//     // `;
//     const actionPlanExpand = `mde_Questionaire($select=mde_name),mde_AssessmentAccount($select=mde_name,mde_questionairestatus),mde_AssessmentUnit($select=name)`;
//     let url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq $        {assessmentUnit}&$expand=${actionPlanExpand}`;
//     if (isHistorical || isInProgress || isRejected) {
//         if (isInProgress) {
//             // A plan belongs in the Pending list only while it still has a pending item, i.e. an item that is
//             // not Under Review, Rejected (goes to Resubmit), Closed, Terminated or Submitted.
//             try {
//                 const nonPendingItemStatuses = ACTION_PLAN_ITEM_STATUSES
//                     .filter(item => ["Under Review", "Rejected", "Closed", "Terminated", "Submitted"].includes(item.name))
//                     .map(item => `mde_actionitemstatus ne ${item.value}`)
//                     .join(' and ');
//                 const pendingItemsUrl = `${baseUrl}v9.1/mde_actionitems?$select=_mde_actionplan_value&$filter=_mde_assessmententity_value eq ${assessmentUnit} and ${nonPendingItemStatuses}`;
//                 const pendingItemsRes = await httpntlmGetAsync({ ...configObj, url: pendingItemsUrl, headers: headersOdata });
//                 if (pendingItemsRes?.statusCode === 200) {
//                     pendingPlanIds = new Set((JSON.parse(pendingItemsRes.body)?.value || [])
//                         .map(i => String(i?._mde_actionplan_value || '').toLowerCase())
//                         .filter(Boolean));
//                 }
//             } catch (e) {
//                 console.error('fetchActionPlans: pending action item lookup failed', e);
//             }
//             status = ACTION_PLAN_ITEM_STATUSES.filter(item => (item.name == "Pending" || item.name == "In Progress" || item.name == "Warning 1" || item.name == "Warning 2" || item.name == "Warning 3" || item.name == "Suspension" || item.name == "strike off"))
//                 .map(x => `'${x?.value}'`);
//             url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and 
//             Microsoft.Dynamics.CRM.In(PropertyName=@p1,PropertyValues=@p2)&@p1='mde_actionplanstatus'&@p2=[${status}]&$expand=${actionPlanExpand}`
//         }
//         else if (isRejected) {
//             status = ACTION_PLAN_ITEM_STATUSES.filter(item => item.name == "Rejected")[0]?.value;
//             // A plan is "returned" when the plan itself is Rejected OR any of its action items is Rejected
//             // (CRM can leave the plan status as Pending / In Progress when only some items are returned).
//             let planIdsWithRejectedItems = [];
//             try {
//                 const rejectedItemsUrl = `${baseUrl}v9.1/mde_actionitems?$select=_mde_actionplan_value&$filter=_mde_assessmententity_value eq ${assessmentUnit} and mde_actionitemstatus eq ${status}`;
//                 const rejectedItemsRes = await httpntlmGetAsync({ ...configObj, url: rejectedItemsUrl, headers: headersOdata });
//                 if (rejectedItemsRes?.statusCode === 200) {
//                     const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
//                     planIdsWithRejectedItems = [...new Set(
//                         (JSON.parse(rejectedItemsRes.body)?.value || [])
//                             .map(i => i?._mde_actionplan_value)
//                             .filter(id => id && guidRegex.test(id))
//                     )];
//                 }
//             } catch (e) {
//                 console.error('fetchActionPlans: rejected action item lookup failed', e);
//             }
//             const rejectedPlanFilter = planIdsWithRejectedItems.length > 0
//                 ? `(mde_actionplanstatus eq ${status} or ${planIdsWithRejectedItems.map(id => `mde_actionplanid eq ${id}`).join(' or ')})`
//                 : `mde_actionplanstatus eq ${status}`;
//             url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and ${rejectedPlanFilter}&$expand=${actionPlanExpand}`
//         }
//         else if (isHistorical) {
//             // status = ACTION_PLAN_ITEM_STATUSES.filter(item => item.name == "Pending")[0]?.value;
//             // url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and mde_actionplanstatus ne ${status}`
//             // url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=mde_Questionaire($select=mde_name),mde_AssessmentUnit($select=name)`;
//             url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=${actionPlanExpand}`;
//         }
//     }
//     let config = { ...configObj, url: url, headers: headersOdata };

//     httpntlm.get(config, function success(error, response) {

//         if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
//             let resp = (JSON.parse(response?.body))?.value;
//             if (isInProgress && pendingPlanIds && Array.isArray(resp)) {
//                 resp = resp.filter(ele => pendingPlanIds.has(String(ele?.mde_actionplanid || '').toLowerCase()));
//             }
//             let respData = {};
//             let arr = [];
//             if (resp && resp?.length > 0) {

//                 resp?.forEach((ele) => {
//                     let value = {
//                         actionPlanId: ele?.mde_actionplanid,
//                         actionId: ele?.mde_actionid,
//                         actionPlanName: ele?.mde_name,
//                         assessmentName: ele?.mde_Questionaire?.mde_name,
//                         assessmentAccountId: ele?._mde_assessmentaccount_value,
//                         assessmentAccountName: ele?.mde_AssessmentAccount?.mde_name,
//                         assessmentStatus: ele?.mde_AssessmentAccount?.mde_questionairestatus,
//                         assessmentUnitName: ele?.mde_AssessmentUnit?.name,
//                         assessmentNameArabic: ele?.mde_Questionaire?.mde_name,
//                         startDate: ele?.createdon,
//                         endDate: ele?.mde_actionplantargetdate,
//                         actionPlanNameArabic: ele?.mde_actionplannamearabic,
//                         actionPlanDescription: ele?.mde_actionplandescription,
//                         actionPlanDescriptionArabic: ele?.mde_actionplandescriptionarabic,
//                         actionPlanStatus: ACTION_PLAN_ITEM_STATUSES.filter(item => item?.value == ele?.mde_actionplanstatus)[0]?.name
//                     }
//                     if (value) {
//                         arr.push(value);
//                     }
//                 })
//             }
//             respData["actionPlans"] = arr;
//             return res.status(200).send({
//                 'body': {
//                     data: encrypt_value(respData),
//                     error: null
//                 }
//             });
//         } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
//             return res.status(500).send({
//                 'body': {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         } else if (error) {
//             return res.status(500).send({
//                 'body': {
//                     data: null,
//                     // error: 'Server Error'
//                     error: error
//                 }
//             });
//             //return error;
//         }
//     });

// });

app.post('/fetchActionPlans', async function (req, res, next) {
    let decryptedRqst = decrypt_value(req?.body?.rqstBody);
    let assessmentUnit = decryptedRqst?.assessmentUnitGuid;
    let isRejected = decryptedRqst?.isRejected ? true : false;
    let isInProgress = decryptedRqst?.isPending ? true : false;
    let isHistorical = decryptedRqst?.isHistorical ? true : false;
    let status;
    let pendingPlanIds = null; // null = lookup not done / failed -> do not filter
    let errorData = {};

    // let url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}`;
    // let url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=mde_Questionaire($select=mde_name),mde_AssessmentUnit($select=name)
    // `;
    const actionPlanExpand = `mde_Questionaire($select=mde_name),mde_AssessmentAccount($select=mde_name,mde_questionairestatus),mde_AssessmentUnit($select=name)`;
    let url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=${actionPlanExpand}`;
    if (isHistorical || isInProgress || isRejected) {
        if (isInProgress) {
            // Pending list = plans that still have at least one pending action item (by ITEM status),
            // whatever the plan's own status is. A plan can be in Pending and Resubmit at the same time.
            const pendingIds = await getPlanIdsByActionItemStatus(assessmentUnit, PENDING_ACTION_ITEM_STATUS_CODES);
            if (pendingIds) {
                pendingPlanIds = pendingIds;
                url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=${actionPlanExpand}`;
            } else {
                // lookup failed: fall back to the plan status
                status = ACTION_PLAN_STATUSES.filter(item => ["Pending", "In Progress", "Warning 1", "Warning 2", "Warning 3", "Suspension", "strike off"].includes(item.name))
                    .map(x => `'${x?.value}'`);
                url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and 
            Microsoft.Dynamics.CRM.In(PropertyName=@p1,PropertyValues=@p2)&@p1='mde_actionplanstatus'&@p2=[${status}]&$expand=${actionPlanExpand}`;
            }
        }
        else if (isRejected) {
            // Resubmit list = plans with at least one returned (Return By Inspector) action item, or a plan that is itself returned.
            const rejectedIds = await getPlanIdsByActionItemStatus(assessmentUnit, [REJECTED_ACTION_ITEM_STATUS_CODE]);
            const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const planIdsWithRejectedItems = rejectedIds ? [...rejectedIds].filter(id => guidRegex.test(id)) : [];
            const rejectedPlanFilter = planIdsWithRejectedItems.length > 0
                ? `(mde_actionplanstatus eq ${REJECTED_ACTION_PLAN_STATUS_CODE} or ${planIdsWithRejectedItems.map(id => `mde_actionplanid eq ${id}`).join(' or ')})`
                : `mde_actionplanstatus eq ${REJECTED_ACTION_PLAN_STATUS_CODE}`;
            url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and ${rejectedPlanFilter}&$expand=${actionPlanExpand}`;
        }
        else if (isHistorical) {
            // status = ACTION_PLAN_ITEM_STATUSES.filter(item => item.name == "Pending")[0]?.value;
            // url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and mde_actionplanstatus ne ${status}`
            // url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=mde_Questionaire($select=mde_name),mde_AssessmentUnit($select=name)`;
            url = `${baseUrl}v9.1/mde_actionplans?$filter=_mde_assessmentunit_value eq ${assessmentUnit}&$expand=${actionPlanExpand}`;
        }
    }
    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {

        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            if (isInProgress && pendingPlanIds && Array.isArray(resp)) {
                resp = resp.filter(ele => pendingPlanIds.has(String(ele?.mde_actionplanid || '').toLowerCase()));
            }
            let respData = {};
            let arr = [];
            if (resp && resp?.length > 0) {

                resp?.forEach((ele) => {
                    let value = {
                        actionPlanId: ele?.mde_actionplanid,
                        actionId: ele?.mde_actionid,
                        actionPlanName: ele?.mde_name,
                        assessmentName: ele?.mde_Questionaire?.mde_name,
                        assessmentAccountId: ele?._mde_assessmentaccount_value,
                        assessmentAccountName: ele?.mde_AssessmentAccount?.mde_name,
                        assessmentStatus: ele?.mde_AssessmentAccount?.mde_questionairestatus,
                        assessmentUnitName: ele?.mde_AssessmentUnit?.name,
                        assessmentNameArabic: ele?.mde_Questionaire?.mde_name,
                        startDate: ele?.createdon,
                        endDate: ele?.mde_actionplantargetdate,
                        actionPlanNameArabic: ele?.mde_actionplannamearabic,
                        actionPlanDescription: ele?.mde_actionplandescription,
                        actionPlanDescriptionArabic: ele?.mde_actionplandescriptionarabic,
                        actionPlanStatus: ACTION_PLAN_STATUSES.filter(item => item?.value == ele?.mde_actionplanstatus)[0]?.name
                    }
                    if (value) {
                        arr.push(value);
                    }
                })
            }
            respData["actionPlans"] = arr;
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    // error: 'Server Error'
                    error: error
                }
            });
            //return error;
        }
    });

});

// Left menu counts: number of plans on the Pending and Resubmit pages.
// Uses the same rules as /fetchActionPlans (isPending / isRejected) so the menu always matches the lists.
app.post('/fetchActionPlanCounts', async function (req, res, next) {
    try {
        const decryptedRqst = decrypt_value(req?.body?.rqstBody);
        const assessmentUnit = req.user?.assessmentUnitValue || decryptedRqst?.assessmentUnitGuid;
        if (!assessmentUnit) {
            return res.status(400).send({ body: { data: null, error: 'Assessment unit not found' } });
        }

        const plansUrl = `${baseUrl}v9.1/mde_actionplans?$select=mde_actionplanid,mde_actionplanstatus&$filter=_mde_assessmentunit_value eq ${assessmentUnit}`;
        const [plansRes, pendingIds, rejectedIds] = await Promise.all([
            httpntlmGetAsync({ ...configObj, url: plansUrl, headers: headersOdata }),
            getPlanIdsByActionItemStatus(assessmentUnit, PENDING_ACTION_ITEM_STATUS_CODES),
            getPlanIdsByActionItemStatus(assessmentUnit, [REJECTED_ACTION_ITEM_STATUS_CODE])
        ]);

        if (plansRes?.statusCode !== 200) {
            return res.status(500).send({ body: { data: null, error: 'Server Error' } });
        }
        const plans = JSON.parse(plansRes.body)?.value || [];
        const planId = (plan) => String(plan?.mde_actionplanid || '').toLowerCase();

        // Pending: plans with at least one pending item. If that lookup failed, fall back to the plan status (same as the list).
        const pendingPlanStatusCodes = ACTION_PLAN_STATUSES
            .filter(item => ["Pending", "In Progress", "Warning 1", "Warning 2", "Warning 3", "Suspension", "strike off"].includes(item.name))
            .map(item => Number(item.value));
        const pendingCount = pendingIds
            ? plans.filter(plan => pendingIds.has(planId(plan))).length
            : plans.filter(plan => pendingPlanStatusCodes.includes(Number(plan?.mde_actionplanstatus))).length;

        // Resubmit: plans that are returned themselves, or have at least one item returned by the inspector.
        const rejectedCount = plans.filter(plan =>
            Number(plan?.mde_actionplanstatus) === REJECTED_ACTION_PLAN_STATUS_CODE ||
            (rejectedIds && rejectedIds.has(planId(plan)))
        ).length;

        return res.status(200).send({
            body: {
                data: encrypt_value({ pendingCount, rejectedCount }),
                error: null
            }
        });
    } catch (err) {
        console.error('fetchActionPlanCounts failed', err);
        return res.status(500).send({ body: { data: null, error: 'Server Error' } });
    }
});

app.post('/fetchActionItems', function (req, res, next) {
    let decryptedRqst = decrypt_value(req?.body?.rqstBody);
    let actionPlan = decryptedRqst?.actionPlanGuid;
    let errorData = {};
    let assessmentUnit = req.user?.assessmentUnitValue
    const ACTION_ITEM_CRITICALITY = [
        { name: "Low", nameArabic: "قليل", value: 1 },
        { name: "Medium", nameArabic: "واسطة", value: 2 },
        { name: "High", nameArabic: "عالي", value: 3 },
    ]
    let url = baseUrl + `v9.1/mde_actionitems?$expand=
    mde_Category($select=mde_name),
    mde_ActionCategory($select=mde_name),
    mde_ActionItemName($select=mde_name)
    &$filter=_mde_actionplan_value eq ${actionPlan} and _mde_assessmententity_value eq ${assessmentUnit}`
    // let url = baseUrl + `v9.1/mde_actionitems?$expand=
    // mde_Category($select=mde_name),
    // mde_ActionCategory($select=mde_name),
    // mde_ActionItemName($select=mde_name),
    // &$filter=_mde_actionplan_value eq  ${actionPlan}`;

    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {

        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = {};
            let arr = [];
            if (resp && resp?.length > 0) {
                //console.log(resp[0]);
                // TEMPORARY (remove after checking): raw CRM field names of the first action item, to find how it links to its question(s)
                try {
                    const rawFirst = resp[0] || {};
                    console.log('[TEMP actionitem raw keys]', Object.keys(rawFirst).join(', '));
                    console.log('[TEMP actionitem raw lookups]', JSON.stringify(Object.fromEntries(
                        Object.entries(rawFirst).filter(([k]) => /^_.*_value$/.test(k) || /question/i.test(k))
                            .map(([k, v]) => [k, typeof v === 'string' && v.length > 80 ? v.slice(0, 80) + '...' : v])
                    ), null, 2));
                } catch (e) { }
                resp?.forEach((ele) => {
                    let value = {
                        actionItemId: ele?.mde_actionitemid,
                        actionId: ele?.mde_actionitem,
                        // CRM stores the action item NAME in the description fields and the long text in mde_name,
                        // so the two are swapped here: name <- description, description <- mde_name.
                        actionItemName: ele?.mde_actionitemdescription,
                        // actionItemName: ele?.mde_ActionItemName?.mde_name,
                        actionItemNameArabic: ele?.mde_actionitemdescriptionarabic || ele?.mde_actionitemdescription,
                        assessmentEntity: ele?._mde_assessmentunit_value,
                        actionItemDescription: ele?.mde_name,
                        actionItemDescriptionArabic: ele?.mde_actionitemarabicname || ele?.mde_name,
                        actionItemQuestion: ele?.mde_questiondescription,
                        actionItemQuestionArabic: ele?.mde_questiondescriptionarabic,
                        description: ele?.mde_description,
                        descriptionArabic: ele?.mde_descriptionarabic,
                        // comments: ele?.mde_executorcomments,
                        comments: "",
                        commentHistory: ele?.mde_actionitemcommenthistory,
                        actionCategory: ele?.mde_ActionCategory?.mde_name,
                        actionCategoryArabic: ele?.mde_actioncategoryarabic,
                        category: ele?.mde_Category?.mde_name,
                        categoryArabic: ele?.mde_categoryarabic,
                        creationDate: ele?.createdon,
                        targetCompletionDate: ele?.mde_targetcompletiondate,
                        targetDate: ele?.mde_targetdate,
                        actualCompletionDate: ele?.mde_actualcompletiondate,
                        criticality: ACTION_ITEM_CRITICALITY.filter(item => item?.value == ele?.mde_criticality)[0]?.name,
                        // criticalityArabic: ele?.mde_criticalityarabic,
                        criticalityArabic: ACTION_ITEM_CRITICALITY.filter(item => item?.value == ele?.mde_criticality)[0]?.nameArabic,
                        actionItemStatus: ACTION_ITEM_STATUSES.filter(item => item?.value == ele?.mde_actionitemstatus)[0]?.name,
                        actionItemStatusCode: ele?.mde_actionitemstatus,
                        clausenumberonactionitem: ele?.mde_clausenumberonactionitem
                    }
                    if (value) {
                        arr.push(value);
                    }
                })
            }
            respData["actionItems"] = arr;
            console.log(respData);
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    // error: 'Server Error'
                    error: error
                }
            });
            //return error;
        }
    });

});

app.post('/saveActionItem', async function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let actionItemGuid = decryptedRqst?.actionItemGuid;


    let errorData = {};

    //check action item
    let assessmentUnit = req.user?.assessmentUnitValue;
    let uri = baseUrl + `v9.1/mde_actionitems?$expand=mde_Category($select=mde_name),mde_ActionCategory($select=mde_name),mde_ActionItemName($select=mde_name)&$filter=mde_actionitemid eq ${actionItemGuid} and _mde_assessmententity_value eq ${assessmentUnit}`;

    // let uri = baseUrl + `v9.1/mde_actionitems?$expand=
    // mde_Category($select=mde_name),
    // mde_ActionCategory($select=mde_name),
    // mde_ActionItemName($select=mde_name)
    // &$filter=_mde_actionplan_value eq ${actionPlan} and _mde_assessmententity_value eq ${assesmentUnit}`
    let cfg = { ...configObj, url: uri, headers: headersOdata };
    let actionitemResponse = await httpntlmGetAsync(cfg);
    let actionItemFound = actionitemResponse?.statusCode === 200;

    if (!actionItemGuid || !actionItemFound) {
        return res.status(403).send({
            'body': {
                data: null,
                error: 'Action Item not found'
            }
        });
    }

    let rqstBody = {
        // mde_actionitemcomments: decryptedRqst.comments,
        mde_executorcomments: decryptedRqst.comments,
        mde_actionitemcommenthistory: decryptedRqst.commentHistory,
        mde_actualcompletiondate: decryptedRqst.actualCompletionDate,
        mde_actionitemstatus: ACTION_ITEM_STATUSES.filter(item => item.name == "Under Review")[0]?.value
    };


    let url = baseUrl + "v9.1/mde_actionitems(" + decryptedRqst.actionItemGuid + ")";
    let config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };

    httpntlm.patch(config, function success(error, response) {
        let respData = {}
        if (response?.statusCode == 204) {
            respData['isUpdated'] = true;

            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/fetchCountries', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let errorData = {};
    let countryType = decryptedRqst.countryType;
    let assessmentUnit = req.user?.assessmentUnitValue
    let selectedCountryKey = '';
    let typeOfCountry = [{ type: 'Sanctioned', key: 'mde_sanctionedcountry' }, { type: 'FNAF High Risk', key: 'mde_fnafhighrisk' }, { type: 'FNAF Low Risk', key: 'mde_fnaflowrisk' }];
    typeOfCountry.forEach(ele => {
        if (countryType == ele.type) {
            selectedCountryKey = ele.key;
        }
    })
    let url = baseUrl + `v9.1/mde_countries?$select=*&$expand=mde_mde_country_account_Country($select=accountid;$filter=(accountid%20eq%20%7b${assessmentUnit}%7d))&$filter=(mde_mde_country_account_Country/any(o1:(o1/accountid%20eq%20%7b${assesmentUnit}%7d)))&$orderby=mde_name%20asc`;
    // let url = baseUrl + "v9.1/mde_countries";

    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        //console.log('fetchCountries api error: ', error);
        //console.log('fetchCountries api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let countryList = [];
            if (selectedCountryKey == '') {
                resp?.forEach(ele => {
                    countryList.push({
                        countryguid: ele?.mde_countryid,
                        countryname: ele?.mde_name
                    });
                });
            } else {
                resp?.forEach((ele, i) => {
                    if (ele[selectedCountryKey]) {
                        countryList.push({
                            countryguid: ele?.mde_countryid,
                            countryname: ele?.mde_name
                        });
                    }
                });
            }
            let respData = {
                countryList: countryList
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

function dependencyWiseQuestions(questionsList) {

    let initialQuestionsList = questionsList;
    let finalQuesList = [];
    initialQuestionsList.forEach((ele, i) => {
        if (ele.hasParent == undefined || ele.hasParent == false) {
            let notAdded = true;
            finalQuesList.forEach((element, j) => {
                if (ele.quesId == element.quesId) {
                    notAdded = false;
                }
            });
            if (notAdded) {
                finalQuesList.push(ele);
                finalQuesList = checkIfHasSubQues(ele, initialQuestionsList, finalQuesList);
            }
        }
    })

    return finalQuesList;
}

//new apis
app.post('/fetchCategories', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);

    let assessmentUnit = req.user.assessmentUnitValue
    let questionnaire = decryptedRqst.questionnaire;
    let assessmentType = decryptedRqst.assessmentType;
    let ques = decryptedRqst.ques;
    let actionType = decryptedRqst.actionType;
    let isResubmit = actionType == 'resubmit' ? true : false;
    let selectedAssessmentValue;
    let typesOfAssessments = [{ name: 'General', value: 755020000 }, { name: 'Inherent Risk', value: 755020001 }, { name: 'Controls', value: 755020002 }];
    typesOfAssessments.forEach(ele => {
        if (ele.name == assessmentType) {
            selectedAssessmentValue = ele?.value;
        }
    });
    let errorData = {};
    let url;

    url = baseUrl + "v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%3E%0A%20%20%3Centity%20name%3D%22mde_questionaireaccounts%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_questionaireaccountsid%22%20%2F%3E%0A%20%20%20%20%3Cfilter%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmentunit%22%20operator%3D%22eq%22%20value%3D%22" + assessmentUnit + "%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_questionaire%22%20operator%3D%22eq%22%20value%3D%22" + questionnaire + "%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_questionaire%22%20from%3D%22mde_questionaireid%22%20to%3D%22mde_questionaire%22%20alias%3D%22A%22%3E%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_questions%22%20from%3D%22mde_questionaire%22%20to%3D%22mde_questionaireid%22%20alias%3D%22AQ%22%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questions%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countrytype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_reflectiontypeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_textboxresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatenumberdropdown%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltipdata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogicimpact%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatecustomcontrols%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadataarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemmaster%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_designeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_segmentandindustry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_default%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22owningbusinessunit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatecountry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionlibrary%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatetextbox%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofassessment%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22ownerid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countryresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentboxtype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_descriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numbermaxvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofcondition%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltiparabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionaire%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringmodel%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberminvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_operatingeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogiccontrol%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsevalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentmodule%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionsid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentsmandatoryforoptionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tier%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoretocount%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_response%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_attachmentsrequired%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_impactlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsescore%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_iscommentsmandatory%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_likelihoodlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlikelihood%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populateyesnofield%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberofresponses%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_category%22%20from%3D%22mde_categoryid%22%20to%3D%22mde_categoryname%22%20alias%3D%22QC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_subcategory%22%20from%3D%22mde_subcategoryid%22%20to%3D%22mde_subcategoryname%22%20alias%3D%22QSC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_assessmentunit%22%20from%3D%22mde_assessmentunitid%22%20to%3D%22mde_assessmentmodule%22%20alias%3D%22AM%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E"
    // url = baseUrl + "v9.1/mde_questionses?$select=*&$expand=mde_Categoryname($select=mde_name),mde_subcategoryname($select=mde_name),mde_AssessmentModule($select=mde_name)&$filter=_mde_questionaire_value eq " + questionnaire;
    // if (actionType !== 'resubmit') {
    //     url = baseUrl + "v9.1/mde_questionses?$select=*&$expand=mde_Categoryname($select=mde_name),mde_subcategoryname($select=mde_name),mde_AssessmentModule($select=mde_name)&$filter=_mde_questionaire_value eq " + questionnaire;
    // } else {
    //     url = baseUrl + "v9.1/mde_questionses?$expand=mde_Categoryname($select=mde_name),mde_subcategoryname($select=mde_name),mde_AssessmentModule($select=mde_name)&$filter=_mde_questionaire_value eq " + questionnaire + " and mde_questionsid eq " + ques;
    // }
    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {
        // console.log('fetchCategories api error: ', error);
        // console.log('fetchCategories api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            if (isResubmit) {
                let url = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + questionnaire + " and _mde_assessmentunit_value eq " + assessmentUnit;
                let config = { ...configObj, url: url, headers: headersOdata };
                httpntlm.get(config, function success(error, response) {
                    // console.log('api error: ', error);
                    // console.log('api response: ', response);
                    if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
                        let exeresp = (JSON.parse(response?.body))?.value;
                        if (exeresp.length > 0) {
                            let allAns = exeresp?.filter(ele => ele?.mde_userresponse != null);
                            let allRejectedAnswers = allAns?.filter(ele => (ele?.mde_status == decryptedRqst?.rejectStatus) ||
                                (ele?.mde_status == decryptedRqst?.draftStatus));
                            if (allRejectedAnswers?.length > 0) {
                                resp = resp?.filter(ques => allRejectedAnswers.some(ans => ques['AQ.mde_questionsid'] == ans._mde_questions_value));
                            }
                        }


                        let result = generateCategories(resp, selectedAssessmentValue);
                        return res.status(200).send({
                            'body': {
                                data: encrypt_value(result),
                                error: null
                            }
                        });
                    } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                        return res.status(500).send({
                            'body': {
                                data: null,
                                error: 'Server Error'
                            }
                        });
                    } else if (error) {
                        return res.status(500).send({
                            'body': {
                                data: null,
                                error: 'Server Error'
                            }
                        });
                    }
                });
            }
            else {
                let result = generateCategories(resp, selectedAssessmentValue);
                return res.status(200).send({
                    'body': {
                        data: encrypt_value(result),
                        error: null
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});
// app.post('/fetchTotalNumberOfQuestions', function (req, res, next) {

//     let decryptedRqst = decrypt_value(req.body.rqstBody);
//     let questionnaire = decryptedRqst.questionnaire;
//     let assessmentUnit = decryptedRqst.assessmentUnit;

//     let REJECTED_STATUS = 755020003;
//     if (decryptedRqst.isChecker || decryptedRqst.isMakerCheckerEnabled) {
//         REJECTED_STATUS = decryptedRqst.isChecker ? 755020003 : (decryptedRqst.isMakerCheckerEnabled ? 755020005 : 755020003);
//     }
//     let errorData = {};
//     // let url = baseUrl + "v9.1/mde_questionses?$filter=_mde_questionaire_value eq " + questionnaire;
//     let url = baseUrl + "v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%3E%0A%20%20%3Centity%20name%3D%22mde_questionaireaccounts%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_questionaireaccountsid%22%20%2F%3E%0A%20%20%20%20%3Cfilter%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmentunit%22%20operator%3D%22eq%22%20value%3D%22" + assessmentUnit + "%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_questionaire%22%20operator%3D%22eq%22%20value%3D%22" + questionnaire + "%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_questionaire%22%20from%3D%22mde_questionaireid%22%20to%3D%22mde_questionaire%22%20alias%3D%22A%22%3E%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_questions%22%20from%3D%22mde_questionaire%22%20to%3D%22mde_questionaireid%22%20alias%3D%22AQ%22%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questions%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countrytype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_reflectiontypeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_textboxresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatenumberdropdown%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltipdata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogicimpact%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatecustomcontrols%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadataarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemmaster%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_designeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_segmentandindustry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_default%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22owningbusinessunit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatecountry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionlibrary%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatetextbox%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofassessment%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22ownerid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countryresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentboxtype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_descriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numbermaxvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofcondition%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltiparabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionaire%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringmodel%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberminvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_operatingeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogiccontrol%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsevalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentmodule%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionsid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentsmandatoryforoptionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tier%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoretocount%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_response%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_attachmentsrequired%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_impactlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsescore%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_iscommentsmandatory%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_likelihoodlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlikelihood%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populateyesnofield%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberofresponses%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_category%22%20from%3D%22mde_categoryid%22%20to%3D%22mde_categoryname%22%20alias%3D%22QC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questioncategorynamearabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentquestiontypes%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_nameupdated%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22organizationid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_subcategory%22%20from%3D%22mde_subcategoryid%22%20to%3D%22mde_subcategoryname%22%20alias%3D%22QSC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_category%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22organizationid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategorynamearabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_assessmentunit%22%20from%3D%22mde_assessmentunitid%22%20to%3D%22mde_assessmentmodule%22%20alias%3D%22AM%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentunitid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E"
//     let config = { ...configObj, url: url, headers: headersOdata };
//     // console.log(url)
//     httpntlm.get(config, function success(error, response) {
//         // console.log('fetchTotalNumberOfQuestions api error: ', error);
//         // console.log('fetchTotalNumberOfQuestions api response: ', response);
//         if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
//             let questions = (JSON.parse(response?.body))?.value;
//             let resp = (JSON.parse(response?.body))?.value;
//             let totalNumberOfEachTypeQues = calculateEachTypeQues(resp);
//             let respData = {
//                 totalQuestions: resp?.length,
//                 totalAnswers: 0,
//                 totalEachTypeQuestions: totalNumberOfEachTypeQues,
//                 totalReviewedAnswers: 0
//             }
//             let url = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + questionnaire + " and _mde_assessmentunit_value eq " + assessmentUnit;
//             let config = { ...configObj, url: url, headers: headersOdata };
//             httpntlm.get(config, function success(error, response) {
//                 // console.log('fetchTotalNumberOfQuestions responses api error: ', error);
//                 // console.log('fetchTotalNumberOfQuestions responses api response: ', response);
//                 if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
//                     let resp = (JSON.parse(response?.body))?.value;
//                     if (resp?.length > 0) {

//                         questions.forEach(question => {
//                             let answers = resp?.filter(ans => question['AQ.mde_questionsid'] == ans?._mde_questions_value);
//                             if (answers.length > 1) {
//                                 let temp = answers;
//                             }
//                         })

//                         // let allAns = resp?.filter(ele => ele?.mde_userresponse != null);
//                         let allAns = resp;
//                         respData.totalAnswers = allAns.length;
//                         let allReviewAnswers = resp?.filter(ele => (ele?.mde_status == 755020001 || ele?.mde_status == 755020005));
//                         let allRejectAnswers = resp?.filter(ele => (ele?.mde_status == REJECTED_STATUS));
//                         let allDraft = resp?.filter(ele => (ele?.mde_status == 755020000));
//                         respData.totalReviewedAnswers = allReviewAnswers.length;
//                         respData.totalRejectedAnswers = allRejectAnswers.length;
//                         respData.totalDraftAnswers = allDraft.length;
//                     } else {
//                         respData.totalAnswers = 0;
//                     }
//                     respData.notAnswered = respData.totalQuestions - respData.totalAnswers;
//                     respData.totalEachTypeQuestions = calculateEachTypeAnswers(respData.totalEachTypeQuestions, resp, REJECTED_STATUS);
//                     return res.status(200).send({
//                         'body': {
//                             data: encrypt_value(respData),
//                             error: null
//                         }
//                     });
//                 } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
//                     return res.status(500).send({
//                         'body': {
//                             data: null,
//                             error: 'Server Error'
//                         }
//                     });
//                 } else if (error) {
//                     return error;
//                 }
//             });
//         } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
//             return res.status(500).send({
//                 'body': {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         } else if (error) {
//             return error;
//         }
//     });
// });

//new fetchtotal api
app.post('/fetchTotalNumberOfQuestions', async function (req, res, next) {
    try {
        const decryptedRqst = decrypt_value(req.body.rqstBody);
        const questionnaire = decryptedRqst.questionnaire;
        const assessmentUnit = decryptedRqst.assessmentUnit;
        const REJECTED_STATUS = 755020003; // or retrieve dynamically if needed

        // First API call - fetch questions
        // let url = baseUrl + "v9.1/mde_questionses?$filter=_mde_questionaire_value eq " + questionnaire;
        let questionsUrl = baseUrl + "v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%3E%0A%20%20%3Centity%20name%3D%22mde_questionaireaccounts%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_questionaireaccountsid%22%20%2F%3E%0A%20%20%20%20%3Cfilter%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmentunit%22%20operator%3D%22eq%22%20value%3D%22" + assessmentUnit + "%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_questionaire%22%20operator%3D%22eq%22%20value%3D%22" + questionnaire + "%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_questionaire%22%20from%3D%22mde_questionaireid%22%20to%3D%22mde_questionaire%22%20alias%3D%22A%22%3E%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_questions%22%20from%3D%22mde_questionaire%22%20to%3D%22mde_questionaireid%22%20alias%3D%22AQ%22%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questions%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countrytype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_reflectiontypeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_textboxresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatenumberdropdown%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltipdata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogicimpact%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatecustomcontrols%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadataarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemmaster%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_designeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_segmentandindustry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_default%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22owningbusinessunit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatecountry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionlibrary%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatetextbox%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofassessment%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22ownerid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countryresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentboxtype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_descriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numbermaxvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofcondition%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltiparabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionaire%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringmodel%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberminvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_operatingeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogiccontrol%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsevalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentmodule%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionsid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentsmandatoryforoptionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tier%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoretocount%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_response%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_attachmentsrequired%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_impactlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsescore%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_iscommentsmandatory%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_likelihoodlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlikelihood%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populateyesnofield%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberofresponses%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_category%22%20from%3D%22mde_categoryid%22%20to%3D%22mde_categoryname%22%20alias%3D%22QC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questioncategorynamearabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentquestiontypes%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_nameupdated%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22organizationid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_subcategory%22%20from%3D%22mde_subcategoryid%22%20to%3D%22mde_subcategoryname%22%20alias%3D%22QSC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_category%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22organizationid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategorynamearabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_assessmentunit%22%20from%3D%22mde_assessmentunitid%22%20to%3D%22mde_assessmentmodule%22%20alias%3D%22AM%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentunitid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E"
        const questionsConfig = { ...configObj, url: questionsUrl, headers: headersOdata };
        const questionsResponse = await httpntlmGetAsync(questionsConfig);

        if (![200, 201, 204].includes(questionsResponse.statusCode)) {
            return res.status(500).send({ body: { data: null, error: 'Server Error fetching questions' } });
        }

        const questions = JSON.parse(questionsResponse.body).value;
        // console.log("questions", questions)

        const totalNumberOfEachTypeQues = calculateEachTypeQues(questions);
        // console.log("totalNumberOfEachTypeQues", totalNumberOfEachTypeQues)

        let respData = {
            totalQuestions: questions.length,
            totalAnswers: 0,
            totalEachTypeQuestions: totalNumberOfEachTypeQues,
            totalReviewedAnswers: 0,
            totalRejectedAnswers: 0,
            totalDraftAnswers: 0,
            notAnswered: 0
        };

        // Second API call - fetch executor responses
        const responsesUrl = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + questionnaire + " and _mde_assessmentunit_value eq " + assessmentUnit;
        const responsesConfig = { ...configObj, url: responsesUrl, headers: headersOdata };
        const responsesResponse = await httpntlmGetAsync(responsesConfig);

        if (![200, 201, 204].includes(responsesResponse.statusCode)) {
            return res.status(500).send({ body: { data: null, error: 'Server Error fetching responses' } });
        }

        const executorResponses = JSON.parse(responsesResponse.body).value;

        // console.log("executorResponses", executorResponses)

        if (executorResponses.length > 0) {
            questions.forEach(question => {
                const matchingAnswers = executorResponses.filter(ans => question['AQ.mde_questionsid'] === ans._mde_questions_value);
                if (matchingAnswers.length > 1) {
                    // Optional: handle duplicate answers if needed
                }
            });

            respData.totalAnswers = executorResponses.length;

            respData.totalReviewedAnswers = executorResponses.filter(ans => [755020001, 755020005].includes(ans.mde_status)).length;
            respData.totalRejectedAnswers = executorResponses.filter(ans => ans.mde_status === REJECTED_STATUS).length;//755020003
            respData.totalDraftAnswers = executorResponses.filter(ans => ans.mde_status === 755020000).length;
        } else {
            respData.totalAnswers = 0;
        }
        // console.log("totalReviewedAnswers", respData.totalReviewedAnswers)
        // console.log("totalRejectedAnswers", respData.totalRejectedAnswers)
        // console.log("totalDraftAnswers", respData.totalDraftAnswers)

        respData.notAnswered = respData.totalQuestions - respData.totalAnswers;
        respData.totalEachTypeQuestions = calculateEachTypeAnswers(respData.totalEachTypeQuestions, executorResponses, REJECTED_STATUS);
        // console.log(" respData.totalEachTypeQuestions ", respData.totalEachTypeQuestions)
        return res.status(200).send({
            body: {
                data: encrypt_value(respData),
                error: null
            }
        });
    } catch (error) {
        console.error('Error in /fetchTotalNumberOfQuestions:', error);
        return res.status(500).send({ body: { data: null, error: 'Server Error' } });
    }
});

app.post('/fetchGeneralQuestions', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let assessmentUnit = req.user?.assessmentUnitValue
    let questionnaire = decryptedRqst.questionnaire;
    let assessmentType = decryptedRqst.assessmentType;
    let categoryName = decryptedRqst.category;
    let subcategoryName = decryptedRqst.subcategory;
    let ques = decryptedRqst.ques;
    let isResubmit = decryptedRqst.isResubmit;
    let isChecker = decryptedRqst.isChecker;
    let selectedAssessmentValue;
    let typesOfAssessments = [{ name: 'General', value: 755020000 }, { name: 'Inherent Risk', value: 755020001 }, { name: 'Controls', value: 755020002 }];
    typesOfAssessments.forEach(ele => {
        if (ele.name == assessmentType) {
            selectedAssessmentValue = ele?.value;
        }
    });
    let typeOfCountry = [{ name: 'All', value: 755020000 }, { name: 'Sanctioned', value: 755020001 }, { name: 'FNAF High Risk', value: 755020002 }, { name: 'FNAF Low Risk', value: 755020003 }];
    let countryControlType = [{ name: 'dropdown', value: 755020000 }, { name: 'multiselect', value: 755020001 }];
    let typeOfQuestion = [{ name: 'dependent', value: 755020000 }, { name: 'independent', value: 755020001 }];
    let typeOfTextboxResponse = [{ name: 'alphanumeric', value: 755020000 }, { name: 'numeric', value: 755020001 }];
    let errorData = {};
    let url;
    url = baseUrl + "v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%3E%0A%20%20%3Centity%20name%3D%22mde_questionaireaccounts%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_questionaireaccountsid%22%20%2F%3E%0A%20%20%20%20%3Cfilter%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmentunit%22%20operator%3D%22eq%22%20value%3D%22" + assessmentUnit + "%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_questionaire%22%20operator%3D%22eq%22%20value%3D%22" + questionnaire + "%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_questionaire%22%20from%3D%22mde_questionaireid%22%20to%3D%22mde_questionaire%22%20alias%3D%22A%22%3E%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_questions%22%20from%3D%22mde_questionaire%22%20to%3D%22mde_questionaireid%22%20alias%3D%22AQ%22%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questions%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countrytype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_reflectiontypeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_textboxresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatenumberdropdown%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltipdata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogicimpact%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatecustomcontrols%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadataarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemmaster%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_designeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_segmentandindustry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_default%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22owningbusinessunit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatecountry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionlibrary%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatetextbox%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofassessment%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22ownerid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countryresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentboxtype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_descriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numbermaxvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofcondition%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltiparabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionaire%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringmodel%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberminvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_operatingeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogiccontrol%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsevalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentmodule%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionsid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentsmandatoryforoptionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tier%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoretocount%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_response%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_attachmentsrequired%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_impactlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsescore%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_iscommentsmandatory%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_likelihoodlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlikelihood%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populateyesnofield%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberofresponses%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_category%22%20from%3D%22mde_categoryid%22%20to%3D%22mde_categoryname%22%20alias%3D%22QC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questioncategorynamearabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentquestiontypes%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_nameupdated%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22organizationid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_subcategory%22%20from%3D%22mde_subcategoryid%22%20to%3D%22mde_subcategoryname%22%20alias%3D%22QSC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_category%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22organizationid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategorynamearabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_assessmentunit%22%20from%3D%22mde_assessmentunitid%22%20to%3D%22mde_assessmentmodule%22%20alias%3D%22AM%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentunitid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E"
    // url = baseUrl + "v9.1/mde_questionses?$expand=mde_Categoryname($select=mde_name),mde_subcategoryname($select=mde_name),mde_AssessmentModule($select=mde_name)&$filter=_mde_questionaire_value eq " + questionnaire;

    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        // console.log('fetchGeneralQuestions api error: ', error);
        // console.log('fetchGeneralQuestions api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let totalNumberOfEachTypeQues = calculateEachTypeQues(resp);
            let quesObj = {
                totalQuestions: resp?.length,
                totalEachTypeQuestions: totalNumberOfEachTypeQues,
                categoryName: categoryName,
                subcategoryName: subcategoryName,
                zones: [{
                    title: subcategoryName
                }]
            }
            let respFinal = resp;
            // if (isResubmit) {
            //     respFinal = resp?.filter(ele => ele.mde_questionsid == ques);
            // }
            const assessmentCatSubcatFilteredQues = respFinal.filter(element =>
                element?.['AQ.mde_typeofassessment'] == selectedAssessmentValue &&
                element?.['QC.mde_name'] == categoryName &&
                element?.['QSC.mde_name'] == subcategoryName);
            let fieldsList = [];
            respFinal.forEach((ele, i) => {
                if (ele?.['AQ.mde_typeofassessment'] == selectedAssessmentValue
                    // && ele?.mde_Categoryname?.mde_name == categoryName
                    // && ele?.mde_subcategoryname?.mde_name == subcategoryName
                ) {
                    let controlsObj = {
                        quesId: ele?.['AQ.mde_questionid'],
                        quesguid: ele?.['AQ.mde_questionsid'],
                        controlType: '',
                        label: ele?.['AQ.mde_description'],
                        labelArabic: ele?.['AQ.mde_descriptionarabic'] ? ele?.['AQ.mde_descriptionarabic'] : ele?.['AQ.mde_description'],
                        controls: [],
                        assessmentModule: ele?.['AM.mde_name'],
                        // isHidden: false,
                        // hasSubQues: ele?._mde_questions_value ? true : false,
                        // hasParent: false,
                        isHidden: false,
                        hasSubQues: false,
                        hasParent: (ele?.['AQ.mde_questions'] == null) ? false : (ele?.['AQ.mde_questions'] ? true : false),
                        quesName: ele?.['QC.mde_name'],
                        quesArabicName: ele?.['AQ.mde_questionarabic'] ? ele?.['AQ.mde_questionarabic'] : ele?.['QC.mde_name'],
                        notesRequired: ele?.['AQ.mde_attachmentsrequired'],
                        iscommentsmandatory: ele?.['AQ.mde_iscommentsmandatory'],
                        commentsmandatoryforoptionnumber: ele?.['AQ.mde_commentsmandatoryforoptionnumber'],
                        //commentboxtype: ele?.mde_commentboxtype,
                        categoryName: ele?.['QC.mde_name'],
                        subcategoryName: ele?.['QSC.mde_name']
                    }
                    // console.log(typeof (ele?.mde_commentsmandatoryforoptionnumber))
                    //console.log("_mde_questions_value:", ele?._mde_questions_value)
                    if (ele?.['AQ.mde_commentsmandatoryforoptionnumber'] > -1 && ele?.['AQ.mde_commentboxtype'] > 0) {
                        let validationTypeArr = typeOfTextboxResponse.filter(typeRes => typeRes?.value == ele?.['AQ.mde_commentboxtype']);
                        controlsObj.commentboxtype = validationTypeArr[0].name;
                        // console.log(controlsObj.commentboxtype)
                    }

                    let controlTypes = [], controlOptions = [], controlOptArabic = [];
                    let dropdownType = [];

                    typeOfQuestion.forEach(quesType => {
                        if (quesType?.value == ele?.['AQ.mde_typeofquestion']) {
                            controlsObj.quesType = quesType.name;
                        }
                    });
                    let validationType;
                    if (ele?.['AQ.mde_ispopulatetextbox'] && ele?.['AQ.mde_textboxresponsetype']) {
                        let validationTypeArr = typeOfTextboxResponse.filter(typeRes => typeRes?.value == ele?.['AQ.mde_textboxresponsetype']);
                        validationType = validationTypeArr[0].name;
                    }

                    if ((ele?.['AQ.mde_populatecustomcontrols'] == undefined || !ele?.['AQ.mde_populatecustomcontrols'])
                        && (ele?.['AQ.mde_populatenumberdropdown'] == undefined || !ele?.['AQ.mde_populatenumberdropdown'])
                        && (ele?.['AQ.mde_populateyesnofield'] == undefined || !ele?.['AQ.mde_populateyesnofield'])
                        && (ele?.['AQ.mde_ispopulatecountry'] == undefined || !ele?.['AQ.mde_ispopulatecountry']) &&
                        (ele?.['AQ.mde_ispopulatetextbox'] == undefined || !ele?.['AQ.mde_ispopulatetextbox'])) {
                        controlsObj.controlType = 'textbox';
                        controlTypes.push('textbox');
                        controlOptions.push('');
                        controlOptArabic.push('');
                        dropdownType.push('textbox');
                    } else {
                        if (ele?.['AQ.mde_populateyesnofield']) {
                            //replace ',' with delimiter ';'
                            //let comma = (controlsObj.controlType != '') ? ',' : '';
                            let comma = (controlsObj.controlType != '') ? ';' : '';
                            controlsObj.controlType = controlsObj.controlType + comma + 'dropdown';
                            controlTypes.push('dropdown');
                            dropdownType.push('yesNoSelect');
                            controlOptions.push('');
                            controlOptArabic.push('');
                        }
                        if (ele?.['AQ.mde_ispopulatecountry']) {
                            //replace ',' with delimiter ';'
                            // let comma = (controlsObj.controlType != '') ? ',' : '';
                            let comma = (controlsObj.controlType != '') ? ';' : '';
                            dropdownType.push('countrySelect');
                            controlOptions.push('');
                            controlOptArabic.push('');
                            let countryControl = 'dropdown';
                            countryControlType.forEach(countrycontrol => {
                                if (countrycontrol?.value == ele?.['AQ.mde_countryresponsetype']) {
                                    countryControl = countrycontrol.name;
                                }
                            });
                            controlsObj.controlType = controlsObj.controlType + comma + countryControl;
                            controlTypes.push(countryControl);
                        }
                        if (ele?.['AQ.mde_populatenumberdropdown']) {
                            //replace ',' with delimiter ';'
                            // let comma = (controlsObj.controlType != '') ? ',' : '';
                            let comma = (controlsObj.controlType != '') ? ';' : '';
                            controlsObj.controlType = controlsObj.controlType + comma + 'dropdown';
                            controlTypes.push('dropdown');
                            dropdownType.push('numberRange');
                            controlOptions.push('');
                            controlOptArabic.push('');
                        }

                        if (ele?.['AQ.mde_ispopulatetextbox'] && validationType) {
                            //replace ',' with delimiter ';'
                            // let comma = (controlsObj.controlType != '') ? ',' : '';
                            let comma = (controlsObj.controlType != '') ? ';' : '';
                            controlsObj.controlType = controlsObj.controlType + comma + 'textbox';
                            controlTypes.push('textbox');
                            controlOptions.push('');
                            controlOptArabic.push('');
                            dropdownType.push(validationType);
                        }
                        if (ele?.['AQ.mde_populatecustomcontrols'] || (ele?.['AQ.mde_responsetype'] && ele?.['AQ.mde_responsemetadata'])) {
                            //replace ',' with delimiter ';'
                            // let comma = (controlsObj.controlType != '') ? ',' : '';
                            let comma = (controlsObj.controlType != '') ? ';' : '';
                            controlsObj.controlType = controlsObj.controlType + comma + (
                                ele?.['AQ.mde_responsetype'] ? ele?.['AQ.mde_responsetype']?.toLowerCase() : ele?.['AQ.mde_responsetype']);
                            let controlTypesArr = [];
                            //replace ',' with delimiter ';'
                            // if (ele?.mde_responsetype?.indexOf(',') > -1) {
                            //     controlTypesArr = ele.mde_responsetype.split(',');
                            // } 
                            if (ele?.['AQ.mde_responsetype']?.indexOf(';') > -1) {
                                controlTypesArr = ele?.['AQ.mde_responsetype']?.split(';');
                            }
                            else {
                                controlTypesArr.push(ele?.['AQ.mde_responsetype'] ? ele?.['AQ.mde_responsetype']?.toLowerCase() : ele?.['AQ.mde_responsetype']);
                            }
                            controlTypes = controlTypes.concat(controlTypesArr);
                            let controlOptionsArr = [];
                            let controlOptionsArrArabic = [];
                            //replace ';' with delimiter '|'
                            // if (ele?.mde_responsemetadata?.indexOf(';') > -1) {
                            //     controlOptionsArr = ele.mde_responsemetadata.split(';');
                            // } 
                            if (ele?.['AQ.mde_responsemetadata']?.indexOf('|') > -1) {
                                controlOptionsArr = ele?.['AQ.mde_responsemetadata']?.split('|');
                            }
                            else {
                                controlOptionsArr.push(ele?.['AQ.mde_responsemetadata']);
                            }
                            let arabicRespMetaData = ele?.['AQ.mde_responsemetadataarabic'];
                            let arabicRespMeta;
                            //replace ';' with delimiter '|' 
                            //replace ',' with delimiter ';'
                            // if ((arabicRespMetaData?.lastIndexOf(';') == (arabicRespMetaData?.length - 1)) ||
                            //     (arabicRespMetaData?.lastIndexOf(',') == (arabicRespMetaData?.length - 1))) {
                            //     arabicRespMeta = arabicRespMetaData?.slice(0, arabicRespMetaData?.length - 1);
                            // } 
                            if ((arabicRespMetaData?.lastIndexOf('|') == (arabicRespMetaData?.length - 1)) ||
                                (arabicRespMetaData?.lastIndexOf(';') == (arabicRespMetaData?.length - 1))) {
                                arabicRespMeta = arabicRespMetaData?.slice(0, arabicRespMetaData?.length - 1);
                            }
                            else {
                                arabicRespMeta = arabicRespMetaData;
                            }
                            //replace ';' with delimiter '|'
                            // if (arabicRespMeta?.indexOf(';') > -1) {
                            //     controlOptionsArrArabic = arabicRespMeta?.split(';');
                            // } 
                            if (arabicRespMeta?.indexOf('|') > -1) {
                                controlOptionsArrArabic = arabicRespMeta?.split('|');
                            }
                            else {
                                controlOptionsArrArabic.push(arabicRespMeta);
                            }

                            //textbox logic comes under customcontrol now
                            if (ele?.['AQ.mde_textboxresponsetype']) {
                                let validationType;
                                let validationTypeArr = typeOfTextboxResponse.filter(typeRes => typeRes?.value == ele?.['AQ.mde_textboxresponsetype']);
                                validationType = validationTypeArr[0].name;
                                dropdownType.push(validationType);
                            }
                            else {

                                dropdownType.push('dropdown');
                            }
                            controlOptions = controlOptions.concat(controlOptionsArr);
                            controlOptArabic = controlOptArabic.concat(controlOptionsArrArabic);
                        } else if (ele?.['AQ.mde_responsetype']) {
                            //replace ',' with delimiter ';'
                            // let comma = (controlsObj.controlType != '') ? ',' : '';
                            let comma = (controlsObj.controlType != '') ? ';' : '';
                            controlsObj.controlType = controlsObj.controlType + comma + (
                                ele?.['AQ.mde_responsetype'] ? ele?.['AQ.mde_responsetype']?.toLowerCase() : ele?.['AQ.mde_responsetype']);
                            let controlTypesArr = [];
                            //replace ',' with delimiter ';'
                            // if (ele?.mde_responsetype?.indexOf(',') > -1) {
                            //     controlTypesArr = ele.mde_responsetype.split(',');
                            // } 
                            if (ele?.['AQ.mde_responsetype']?.indexOf(';') > -1) {
                                controlTypesArr = ele?.['AQ.mde_responsetype'].split(';');
                            }
                            else {
                                controlTypesArr.push(ele?.['AQ.mde_responsetype'] ? ele?.['AQ.mde_responsetype']?.toLowerCase() : ele?.['AQ.mde_responsetype']);
                            }
                            controlTypes = controlTypes.concat(controlTypesArr);
                            controlOptions.push('');
                            controlOptArabic.push('');
                            dropdownType.push('textbox');
                        }
                    }
                    let controlOptionsArabic = [];
                    if (controlOptArabic.length > 0) {
                        let controlOptionsArabicReverse = controlOptArabic.reverse();
                        controlOptionsArabic = controlOptionsArabicReverse;
                    } else {
                        controlOptionsArabic = controlOptArabic;
                    }

                    let dependsOn, basedOnValue, hasParent = false, isHidden = false, hasSubQuestion = false, parentguid;
                    //new logic for parent child logic flip
                    const childList = assessmentCatSubcatFilteredQues.filter(child => ele?.['AQ.mde_questionsid'] == child?.['AQ.mde_questions'])
                    const parentList = assessmentCatSubcatFilteredQues.filter(parent => ele?.['AQ.mde_questions'] == parent?.['AQ.mde_questionsid'])

                    let responseValueChildQuesPair = [];
                    // if (childList?.length > 0) {
                    //     responseValueChildQuesPair = {};
                    // }
                    childList.forEach((child) => {
                        hasSubQuestion = true;
                        // if (!responseValueChildQuesPair[child?.mde_responsevalue]) {
                        //     responseValueChildQuesPair[child?.mde_responsevalue] = [];
                        // }
                        responseValueChildQuesPair.push(
                            {
                                quesguid: child?.['AQ.mde_questionsid'],
                                parentQuesId: ele?.['AQ.mde_questionid'],
                                parentResponseValue: child?.['AQ.mde_responsevalue'],
                                childQuesId: child?.['AQ.mde_questionid']
                            });
                        // responseValueChildQuesPair[child?.mde_responsevalue].push(child?.mde_questionid);
                    })
                    // parentList.forEach((parent) => {
                    //     if (!responseValueParentQuesPair[parent?.mde_responsevalue]) {
                    //         responseValueParentQuesPair[parent?.mde_responsevalue] = [];
                    //     }
                    //     responseValueParentQuesPair[parent?.mde_responsevalue].push(parent?.mde_questionid);
                    // })
                    if (parentList?.length > 0) {
                        hasParent = true;
                        isHidden = true;
                        parentguid = parentList[0]?.mde_questionsid;
                    }
                    //to be removed after checking 'responseValueChildQuesPair' works correctly
                    respFinal.forEach((element, idx) => {
                        if (element?.['AQ.mde_typeofassessment'] == selectedAssessmentValue &&
                            element?.['QC.mde_name'] == categoryName &&
                            element?.['QSC.mde_name'] == subcategoryName) {
                            if (element?.['AQ.mde_questionsid'] == ele?.['AQ.mde_questions'])
                            //if(element?._mde_questions_value == ele?.mde_questionsid)//to be removed after checking 'responseValueChildQuesPair' works correctly
                            {
                                //this is child question flow
                                dependsOn = element?.['AQ.mde_questionid'];//to be removed after checking 'responseValueChildQuesPair' works correctly
                                basedOnValue = element?.['AQ.mde_responsevalue'];//to be removed after checking 'responseValueChildQuesPair' works correctly
                                // isHidden = isChecker ? false : true;

                                // isHidden = true;
                                // hasParent = true;
                            }
                            // if (element?._mde_questions_value == ele?.mde_questionsid) {
                            //     //this is parent question flow
                            //     // hasSubQuestion = true;
                            //     // isHidden = false;
                            //     // hasParent = false;

                            // }
                        }
                    });
                    controlsObj.hasSubQues = hasSubQuestion;
                    controlsObj.isHidden = isHidden;
                    controlsObj.hasParent = hasParent;
                    controlsObj.parentId = dependsOn;
                    controlsObj.parentguid = parentguid;
                    let eachControlOptionsArabicYesNo = [{ eng: 'Yes', arab: 'نعم' }, { eng: 'No', arab: 'رقم' }];
                    let arabicOptionIdx = 0;
                    if (controlOptionsArabic?.length > 0) {
                        arabicOptionIdx = controlOptionsArabic?.length - 1;
                    }
                    for (let j = 0; j < controlTypes.length; j++) {
                        let options = [];
                        let label = '', arabicLabel = '';
                        let isCountryDropdown, countryType;
                        let check = controlTypes[j]?.toLowerCase() == 'country';
                        if (controlTypes[j]?.toLowerCase() == 'dropdown' || controlTypes[j]?.toLowerCase() == 'multiselect' || controlTypes[j]?.toLowerCase() == 'country') {
                            let eachControlOptions = [];
                            let eachControlOptionsArabic = [];

                            if (dropdownType[j] == 'numberRange') {
                                if (ele?.['AQ.mde_numberminvalue'] <= ele?.['AQ.mde_numbermaxvalue']) {
                                    for (let count = ele?.['AQ.mde_numberminvalue']; count <= ele?.['AQ.mde_numbermaxvalue']; count++) {
                                        eachControlOptions.push(count);
                                    }
                                }
                            } else if (dropdownType[j] == 'yesNoSelect') {
                                eachControlOptions = ['Yes', 'No'];
                            } else if (dropdownType[j] == 'countrySelect') {
                                eachControlOptions = [];
                                isCountryDropdown = true;
                                typeOfCountry.forEach(country => {
                                    if (country?.value == ele?.['AQ.mde_countrytype']) {
                                        countryType = country.name;
                                    }
                                });
                                if (countryType == undefined && isCountryDropdown) {
                                    countryType = 'All';
                                }
                                // controlsObj.countryType = countryType;
                            } else {
                                //replace ',' with delimiter ';'
                                // if (controlOptions[j]?.indexOf(',') > -1) {
                                //     eachControlOptions = controlOptions[j]?.split(',');
                                // } 
                                if (controlOptions[j]?.indexOf(';') > -1) {
                                    eachControlOptions = controlOptions[j]?.split(';');
                                }
                                else {
                                    eachControlOptions.push(controlOptions[j]);
                                }
                                if (arabicOptionIdx >= 0) {
                                    let controlOptionsArabicNew;
                                    //replace ',' with delimiter ';'
                                    // if ((controlOptionsArabic[arabicOptionIdx]?.lastIndexOf(',') == (controlOptionsArabic[arabicOptionIdx]?.length - 1))) {
                                    //     controlOptionsArabicNew = controlOptionsArabic[arabicOptionIdx]?.slice(0, controlOptionsArabic[arabicOptionIdx]?.length - 1);
                                    // } 
                                    if ((controlOptionsArabic[arabicOptionIdx]?.lastIndexOf(';') == (controlOptionsArabic[arabicOptionIdx]?.length - 1))) {
                                        controlOptionsArabicNew = controlOptionsArabic[arabicOptionIdx]?.slice(0, controlOptionsArabic[arabicOptionIdx]?.length - 1);
                                    }
                                    else {
                                        controlOptionsArabicNew = controlOptionsArabic[arabicOptionIdx];
                                    }
                                    //replace ',' with delimiter ';'
                                    // if (controlOptionsArabicNew?.indexOf(',') > -1) {
                                    //     eachControlOptionsArabic = controlOptionsArabicNew.split(',');
                                    // } 
                                    if (controlOptionsArabicNew?.indexOf(';') > -1) {
                                        eachControlOptionsArabic = controlOptionsArabicNew.split(';');
                                    }
                                    else {
                                        eachControlOptionsArabic.push(controlOptionsArabicNew);
                                    }

                                    arabicOptionIdx--;

                                }

                            }
                            if (controlTypes[j]?.toLowerCase() == 'multiselect' || controlTypes[j]?.toLowerCase() == 'country') {
                                let eachArabicOptionIdx = 0;
                                if (eachControlOptionsArabic?.length > 0) {
                                    eachArabicOptionIdx = eachControlOptionsArabic?.length - 1;
                                }
                                eachControlOptions?.forEach((opt, k) => {
                                    let arabicValue = opt;
                                    options.push({ key: k, value: opt, valueArabic: arabicValue, checked: false });
                                    if (eachArabicOptionIdx >= 0) {
                                        arabicValue = eachControlOptionsArabic[k];
                                        if (eachControlOptionsArabic[k]) {
                                            options[k].valueArabic = eachControlOptionsArabic[k];
                                            //console.log(eachControlOptionsArabic[k]);
                                        }
                                        eachArabicOptionIdx--;
                                    }

                                });
                                label = '';
                                arabicLabel = '';
                            } else {
                                let eachArabicOptionIdx = 0;
                                if (eachControlOptionsArabic?.length > 0) {
                                    eachArabicOptionIdx = eachControlOptionsArabic?.length - 1;
                                }
                                eachControlOptions?.forEach((opt, k) => {
                                    if (dropdownType[j] == 'yesNoSelect') {
                                        let optionArabic = '';
                                        eachControlOptionsArabicYesNo?.forEach(optArabic => {
                                            if (opt == optArabic.eng) {
                                                optionArabic = optArabic.arab;
                                            }
                                        });
                                        options.push({ key: k, value: opt, valueArabic: optionArabic });
                                    } else {
                                        let arabicValue = opt;
                                        options.push({ key: k, value: opt, valueArabic: arabicValue });
                                        if (eachArabicOptionIdx >= 0) {
                                            arabicValue = eachControlOptionsArabic[k];
                                            if (eachControlOptionsArabic[k]) {
                                                options[k].valueArabic = eachControlOptionsArabic[k];
                                            }
                                            // options.push({ key: k,value: opt,valueArabic: arabicValue});
                                            eachArabicOptionIdx--;
                                        }
                                    }
                                });
                            }
                        } else { options = null }
                        let validationsData;
                        if (controlTypes[j]?.toLowerCase() == 'textbox') {
                            //console.log(dropdownType[j]);
                            if (dropdownType[j] == 'alphanumeric') {
                                validationsData = {
                                    required: {
                                        value: true,
                                        errorMsg: "This field is required",
                                        errorMsgArabic: "هذه الخانة مطلوبه"
                                    },
                                    //skipping because now alphanumeric validation include all special character
                                    // alphanumeric: {
                                    //     value: true,
                                    //     errorMsg: "Only letters or numbers are allowed",
                                    //     errorMsgArabic: "يسمح فقط باستخدام الأحرف أو الأرقام"
                                    // }
                                }
                            } else if (dropdownType[j] == 'numeric') {
                                validationsData = {
                                    required: {
                                        value: true,
                                        errorMsg: "This field is required",
                                        errorMsgArabic: "هذه الخانة مطلوبه"
                                    },
                                    numeric: {
                                        value: true,
                                        errorMsg: "Only numbers are allowed",
                                        errorMsgArabic: "يسمح فقط بالأرقام"
                                    }
                                }
                            }
                        }

                        controlsObj.controls[j] = {
                            label: label,
                            arabicLabel: arabicLabel,
                            type: controlTypes[j] ? controlTypes[j]?.toLowerCase() : controlTypes[j],
                            columnSize: "12",
                            columnSizeLg: "12",
                            columnSizeMd: "12",
                            columnSizeSm: "12",
                            columnSizeXs: "12",
                            options: options,
                            tooltipData: ele?.['AQ.mde_tooltipdata'],
                            tooltipDataArabic: ele?.['AQ.mde_tooltiparabic'] ? ele?.['AQ.mde_tooltiparabic'] : ele?.['AQ.mde_tooltipdata'],
                            isCountryDropdown: isCountryDropdown,
                            countryType: countryType,
                            dependsOn: dependsOn,
                            basedOnValue: basedOnValue,
                            isHidden: isHidden,
                            validation: validationsData,
                            linkedChild: responseValueChildQuesPair
                        }
                    }
                    fieldsList.push(controlsObj);
                }
            });

            let finalQuesList = dependencyWiseQuestions(fieldsList);
            quesObj.zones[0].fields = finalQuesList;

            let respData = {
                questionsList: quesObj
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});
app.post('/fetchAllQuestions', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let questionnaire = decryptedRqst.questionnaire;
    let countryControlType = [{ name: 'dropdown', value: 755020000 }, { name: 'multiselect', value: 755020001 }];
    let typesOfAssessments = [{ name: 'General', value: 755020000 }, { name: 'Inherent Risk', value: 755020001 }, { name: 'Controls', value: 755020002 }];
    let errorData = {};
    let assessmentUnit = req.user?.assessmentUnitValue
    let url = baseUrl + "v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%3E%0A%20%20%3Centity%20name%3D%22mde_questionaireaccounts%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_questionaireaccountsid%22%20%2F%3E%0A%20%20%20%20%3Cfilter%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmentunit%22%20operator%3D%22eq%22%20value%3D%22" + assessmentUnit + "%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_questionaire%22%20operator%3D%22eq%22%20value%3D%22" + questionnaire + "%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_questionaire%22%20from%3D%22mde_questionaireid%22%20to%3D%22mde_questionaire%22%20alias%3D%22A%22%3E%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_questions%22%20from%3D%22mde_questionaire%22%20to%3D%22mde_questionaireid%22%20alias%3D%22AQ%22%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questions%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countrytype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_reflectiontypeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_textboxresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatenumberdropdown%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltipdata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogicimpact%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populatecustomcontrols%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadataarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemmaster%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_designeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_segmentandindustry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_default%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22owningbusinessunit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatecountry%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionlibrary%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_ispopulatetextbox%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofassessment%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofquestion%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22ownerid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_countryresponsetype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentboxtype%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_descriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numbermaxvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_typeofcondition%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tooltiparabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionaire%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringmodel%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberminvalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_operatingeffectivenesslimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlogiccontrol%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsevalue%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentmodule%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionsid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_commentsmandatoryforoptionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_tier%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsemetadata%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoretocount%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_response%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_attachmentsrequired%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_impactlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_responsescore%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_iscommentsmandatory%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_likelihoodlimit%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_scoringlikelihood%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_populateyesnofield%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_numberofresponses%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_category%22%20from%3D%22mde_categoryid%22%20to%3D%22mde_categoryname%22%20alias%3D%22QC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questioncategorynamearabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentquestiontypes%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_nameupdated%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_categoryid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22organizationid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_subcategory%22%20from%3D%22mde_subcategoryid%22%20to%3D%22mde_subcategoryname%22%20alias%3D%22QSC%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_category%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategoryid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22organizationid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_description%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_subcategorynamearabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_assessmentunit%22%20from%3D%22mde_assessmentunitid%22%20to%3D%22mde_assessmentmodule%22%20alias%3D%22AM%22%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdonbehalfby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22importsequencenumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22utcconversiontimezonecode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22versionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdby%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22timezoneruleversionnumber%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22modifiedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22statuscode%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_assessmentunitid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22overriddencreatedon%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E"
    // let url = baseUrl + "v9.1/mde_questionses?$expand=mde_AssessmentModule($select=mde_name),mde_Categoryname($select=*),mde_subcategoryname($select=*)&$filter=_mde_questionaire_value eq " + questionnaire;

    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        // console.log('fetchAllQuestions api error: ', error);
        // console.log('fetchAllQuestions api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let allQuesList = [];
            // const assessmentCatSubcatFilteredQues = resp?.filter(element =>
            //     element.mde_typeofassessment == selectedAssessmentValue &&
            //     element?.mde_Categoryname?.mde_name == categoryName &&
            //     element?.mde_subcategoryname?.mde_name == subcategoryName);
            resp?.forEach((ele, i) => {
                let controlsObj = {
                    quesId: ele?.['AQ.mde_questionid'],
                    quesguid: ele?.['AQ.mde_questionsid'],
                    assessmentModule: ele?.['AM.mde_name'],
                    // hasSubQues: ele?._mde_questions_value ? true : false,
                    // hasParent: false,
                    hasSubQues: false,
                    hasParent: (ele?.['AQ.mde_questions'] == null) ? false : (ele?.['AQ.mde_questions'] ? true : false),
                    controlType: '',
                    category: ele?.['QC.mde_name'],
                    subCategory: ele?.['QSC.mde_name'],
                    section: typesOfAssessments.filter(item => item?.value == ele?.['AQ.mde_typeofassessment'])[0]?.name
                }
                let dependsOn, basedOnValue, hasParent = false, hasSubQuestion = false;//isHidden = false
                //new logic for parent child logic flip
                const childList = resp?.filter(child => ele?.['AQ.mde_questionsid'] == child?.['AQ.mde_questions'])
                const parentList = resp?.filter(parent => ele?.['AQ.mde_questions'] == parent?.['AQ.mde_questionsid'])

                let responseValueChildQuesPair = [];
                // if (childList?.length > 0) {
                //     responseValueChildQuesPair = {};
                // }
                childList.forEach((child) => {
                    hasSubQuestion = true;
                    // if (!responseValueChildQuesPair[child?.mde_responsevalue]) {
                    //     responseValueChildQuesPair[child?.mde_responsevalue] = [];
                    // }
                    responseValueChildQuesPair.push(
                        {
                            parentQuesId: ele?.['AQ.mde_questionid'],
                            parentResponseValue: child?.['AQ.mde_responsevalue'],
                            childQuesId: child?.['AQ.mde_questionid']
                        });
                    // responseValueChildQuesPair[child?.mde_responsevalue].push(child?.mde_questionid);
                })
                // parentList.forEach((parent) => {
                //     if (!responseValueParentQuesPair[parent?.mde_responsevalue]) {
                //         responseValueParentQuesPair[parent?.mde_responsevalue] = [];
                //     }
                //     responseValueParentQuesPair[parent?.mde_responsevalue].push(parent?.mde_questionid);
                // })
                if (parentList?.length > 0) {
                    hasParent = true;
                    isHidden = true;
                    controlsObj.parentguid = parentList[0]?.['AQ.mde_questionsid'];
                }
                resp?.forEach((element, idx) => {
                    if (ele?.['AQ.mde_questionsid'] == element?.['AQ.mde_questions']) {
                        dependsOn = element?.['AQ.mde_questionsid'];
                        basedOnValue = element?.['AQ.mde_responsevalue'];
                        //hasParent = true;
                    }
                });
                controlsObj.hasSubQues = hasSubQuestion;
                controlsObj.hasParent = hasParent;
                // controlsObj.isHidden = isHidden;
                // controlsObj.parentguid = dependsOn;

                controlsObj.basedOnValue = basedOnValue;

                let controlTypes = [], controlOptions = [];
                let dropdownType = [];
                if ((ele?.['AQ.mde_populatecustomcontrols'] == undefined || !ele?.['AQ.mde_populatecustomcontrols'])
                    && (ele?.['AQ.mde_populatenumberdropdown'] == undefined || !ele?.['AQ.mde_populatenumberdropdown'])
                    && (ele?.['AQ.mde_populateyesnofield'] == undefined || !ele?.['AQ.mde_populateyesnofield'])
                    && (ele?.['AQ.mde_ispopulatecountry'] == undefined || !ele?.['AQ.mde_ispopulatecountry']) &&
                    (ele?.['AQ.mde_ispopulatetextbox'] == undefined || !ele?.['AQ.mde_ispopulatetextbox'])) {
                    controlsObj.controlType = 'textbox';
                    controlTypes.push('textbox');
                    controlOptions.push('');
                    dropdownType.push('textbox');
                } else {
                    if (ele?.['AQ.mde_populateyesnofield']) {
                        //replace ',' with delimiter ';'
                        // let comma = (controlsObj.controlType != '') ? ',' : '';
                        let comma = (controlsObj.controlType != '') ? ';' : '';
                        controlsObj.controlType = controlsObj.controlType + comma + 'dropdown';
                        controlTypes.push('dropdown');
                        dropdownType.push('yesNoSelect');
                        controlOptions.push('');
                    }
                    if (ele?.['AQ.mde_ispopulatecountry']) {
                        //replace ',' with delimiter ';'
                        // let comma = (controlsObj.controlType != '') ? ',' : '';
                        let comma = (controlsObj.controlType != '') ? ';' : '';
                        dropdownType.push('countrySelect');
                        controlOptions.push('');
                        let countryControl = 'dropdown';
                        countryControlType.forEach(countrycontrol => {
                            if (countrycontrol?.value == ele?.['AQ.mde_countryresponsetype']) {
                                countryControl = countrycontrol.name;
                            }
                        });
                        controlsObj.controlType = controlsObj.controlType + comma + countryControl;
                        controlTypes.push(countryControl);
                    }
                    if (ele?.['AQ.mde_populatenumberdropdown']) {
                        //replace ',' with delimiter ';'
                        // let comma = (controlsObj.controlType != '') ? ',' : '';
                        let comma = (controlsObj.controlType != '') ? ';' : '';
                        controlsObj.controlType = controlsObj.controlType + comma + 'dropdown';
                        controlTypes.push('dropdown');
                        dropdownType.push('numberRange');
                        controlOptions.push('');
                    }

                    if (ele?.['AQ.mde_ispopulatetextbox']) {
                        //replace ',' with delimiter ';'
                        // let comma = (controlsObj.controlType != '') ? ',' : '';
                        let comma = (controlsObj.controlType != '') ? ';' : '';
                        controlsObj.controlType = controlsObj.controlType + comma + 'textbox';
                        controlTypes.push('textbox');
                        controlOptions.push('');

                    }
                    if (ele?.['AQ.mde_populatecustomcontrols'] || (ele?.['AQ.mde_responsetype'] && ele?.['AQ.mde_responsemetadata'])) {
                        //replace ',' with delimiter ';'
                        // let comma = (controlsObj.controlType != '') ? ',' : '';
                        let comma = (controlsObj.controlType != '') ? ';' : '';
                        controlsObj.controlType = controlsObj.controlType + comma + (
                            ele?.['AQ.mde_responsetype'] ? ele?.['AQ.mde_responsetype']?.toLowerCase() : ele.mde_responsetype);
                        let controlTypesArr = [];
                        //replace ',' with delimiter ';'
                        // if (ele?.mde_responsetype?.indexOf(',') > -1) {
                        //     controlTypesArr = ele.mde_responsetype.split(',');
                        // } 
                        if (ele?.['AQ.mde_responsetype']?.indexOf(';') > -1) {
                            controlTypesArr = ele?.['AQ.mde_responsetype'].split(';');
                        }
                        else {
                            controlTypesArr.push(ele?.['AQ.mde_responsetype'] ? ele?.['AQ.mde_responsetype']?.toLowerCase() : ele?.['AQ.mde_responsetype']);
                        }
                        controlTypes = controlTypes.concat(controlTypesArr);
                        let controlOptionsArr = [];
                        //replace ';' with delimiter '|'
                        // if (ele?.mde_responsemetadata?.indexOf(';') > -1) {
                        //     controlOptionsArr = ele.mde_responsemetadata.split(';');
                        // } 
                        if (ele?.['AQ.mde_responsemetadata']?.indexOf('|') > -1) {
                            controlOptionsArr = ele?.['AQ.mde_responsemetadata'].split('|');
                        }
                        else {
                            controlOptionsArr.push(ele?.['AQ.mde_responsemetadata']);
                        }
                        controlOptions = controlOptions.concat(controlOptionsArr);
                        dropdownType.push('dropdown');
                    } else if (ele?.['AQ.mde_responsetype']) {
                        //replace ',' with delimiter ';'
                        // let comma = (controlsObj.controlType != '') ? ',' : '';
                        let comma = (controlsObj.controlType != '') ? ';' : '';
                        controlsObj.controlType = controlsObj.controlType + comma + (
                            ele?.['AQ.mde_responsetype'] ? ele?.['AQ.mde_responsetype']?.toLowerCase() : ele?.['AQ.mde_responsetype']);
                        let controlTypesArr = [];
                        //replace ',' with delimiter ';'
                        // if (ele?.mde_responsetype?.indexOf(',') > -1) {
                        //     controlTypesArr = ele.mde_responsetype.split(',');
                        // } 
                        if (ele?.['AQ.mde_responsetype']?.indexOf(';') > -1) {
                            controlTypesArr = ele?.['AQ.mde_responsetype'].split(';');
                        }
                        else {
                            controlTypesArr.push(ele?.['AQ.mde_responsetype'] ? ele?.['AQ.mde_responsetype']?.toLowerCase() : ele?.['AQ.mde_responsetype']);
                        }
                        controlTypes = controlTypes.concat(controlTypesArr);
                        controlOptions.push('');
                        dropdownType.push('textbox');
                    }

                }
                allQuesList.push(controlsObj);
            });

            let respData = {
                questionsList: allQuesList
            };

            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

function calculateEachTypeQues(resp) {
    let eachQuesTypeCount = [
        { name: 'General', label: 'Section 1', arabicLabel: 'القسم 1', value: 755020000, totalcount: 0, answered: 0, reviewed: 0, draft: 0, rejected: 0 },
        { name: 'Inherent Risk', label: 'Section 2', arabicLabel: 'القسم 2', value: 755020001, totalcount: 0, answered: 0, reviewed: 0, draft: 0, rejected: 0 },
        { name: 'Controls', label: 'Section 3', arabicLabel: 'القسم 3', value: 755020002, totalcount: 0, answered: 0, reviewed: 0, draft: 0, rejected: 0 }];
    resp?.forEach((ele, i) => {
        eachQuesTypeCount.forEach((eachType, j) => {
            if (ele?.['AQ.mde_typeofassessment'] == eachType?.value) {
                eachQuesTypeCount[j].totalcount++;
            }
        });
    });
    return eachQuesTypeCount;
}
function calculateEachTypeAnswers(eachQuesTypeCount, resp, REJECTED_STATUS) {

    resp?.forEach((ele, i) => {
        eachQuesTypeCount.forEach((eachType, j) => {
            if (ele?.mde_typeofassessment == eachType?.value
                // && (ele?.mde_userresponse != null || ele?.mde_userresponse != undefined)
            ) {

                eachQuesTypeCount[j].answered++;
                if (ele.mde_status == 755020001 || ele.mde_status == 755020005) {

                    eachQuesTypeCount[j].reviewed++;
                }
                if (ele.mde_status == REJECTED_STATUS) {

                    eachQuesTypeCount[j].rejected++;
                }
                if (ele.mde_status == 755020000) {

                    eachQuesTypeCount[j].draft++;
                }
            }
        });
    });
    return eachQuesTypeCount;
}

function generateCategories(resp, selectedAssessmentValue) {
    let categoryList = [];
    let categoryArabicList = [];
    let quesList = [];
    resp?.forEach(ele => {
        if (ele?.['AQ.mde_typeofassessment'] == selectedAssessmentValue) {
            categoryList.push(ele?.['QC.mde_name']);
            if (ele?.['AQ.mde_categoryarabic']) {
                categoryArabicList.push(ele?.['AQ.mde_categoryarabic']);
            } else {
                categoryArabicList.push(ele?.['QC.mde_name']);
            }

            quesList.push(ele);
        }
    });
    let categories = (categoryList.length > 1) ? Array.from(new Set(categoryList)) : categoryList;
    let categoriesArabic = (categoryArabicList.length > 1) ? Array.from(new Set(categoryArabicList)) : categoryArabicList;

    let stages = [];
    categories.forEach((ele, i) => {
        let catObj = { category: ele, categoryArabic: categoriesArabic[i], subCategoryList: [], isCompleted: false };
        stages.push(catObj);
        let subcategoryList = [];
        let subcategoryArabicList = [];

        quesList.forEach((ques, j) => {
            if (ele == ques?.['QC.mde_name']) {
                //console.log('test :', ques);
                subcategoryList.push(ques?.['QSC.mde_name']);
                if (ques?.['AQ.mde_subcategoryarabic']) {
                    subcategoryArabicList.push(ques?.['AQ.mde_subcategoryarabic']);
                } else {
                    subcategoryArabicList.push(ques?.['QSC.mde_name']);
                }

            }
        });

        let subcategories = (subcategoryList.length > 1) ? Array.from(new Set(subcategoryList)) : subcategoryList;
        let subcategoriesArabic = (subcategoryArabicList.length > 1) ? Array.from(new Set(subcategoryArabicList)) : subcategoryArabicList;
        subcategories.forEach((elesub, k) => {
            let subcatObj = { subCategory: elesub, subCategoryArabic: subcategoriesArabic[k], isCompleted: false };
            stages[i].subCategoryList.push(subcatObj);
        });
    });
    let totalNumberOfEachTypeQues = calculateEachTypeQues(resp);
    let respData = {
        stages: stages,
        totalEachTypeQuestions: totalNumberOfEachTypeQues
    }

    return respData;
}

function checkIfHasSubQues(ques, initialQuestionsList, finalQuesList) {
    let finalFinalQuesList = finalQuesList;
    if (ques.hasSubQues) {
        initialQuestionsList.forEach((ele, i) => {
            if (ques.quesId == ele.parentId) {
                finalFinalQuesList.push(ele);
                checkIfHasSubQues(ele, initialQuestionsList, finalFinalQuesList)
            }
        });
    }
    return finalFinalQuesList;
}

app.post('/fetchExecutorResponses', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let questionnaire = decryptedRqst.questionnaire;
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let questionStatus = [{ name: 'Draft', value: 755020000 }, { name: 'Submitted', value: 755020001 },
    { name: 'Approved', value: 755020002 }, { realname: 'Return by Inspector', name: 'Rejected', value: 755020003 }, { name: 'Maker Submitted', value: 755020004 },
    { name: 'Checker Rejected', value: 755020005 }];
    let url = baseUrl + "v9.1/mde_executorresponses?$expand=mde_Questions,mde_category($select=mde_name),mde_subcategory($select=mde_name)&$filter=_mde_questionaire_value eq " + questionnaire + " and _mde_assessmentunit_value eq " + assessmentUnit;

    //v9.1/mde_questionses?$select=*&$expand=mde_Categoryname($select=mde_name)
    // _mde_questions_value
    // _mde_category_value
    let errorData = {};
    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        //console.log('fetchExecutorResponses api error: ', error);
        //console.log('fetchExecutorResponses api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            //console.log("first resp:", resp[0]);
            let responsesList = resp?.map(ele => {
                let quesStat;
                questionStatus.forEach(status => {
                    if (ele.mde_status == status?.value) { quesStat = status.name; }
                });
                //console.log("comment history:", ele?.commentHistory);
                return {
                    quesResponse: ele?.mde_userresponse == 'null' ? null : ele?.mde_userresponse,
                    ques: ele?._mde_questions_value,
                    quesType: ele?.mde_typeofquestion,
                    designResponse: ele?.mde_designeffectivenessrating,
                    operatingResponse: ele?.mde_operatingeffectivenessrating,
                    responseId: ele?.mde_executorresponseid,
                    // comments: ele?.mde_comments,
                    comments: ele?.mde_executorcomments,
                    // commentHistory: ele?.mde_commenthistory?.split('\n'),
                    commentHistory: ele?.mde_commenthistory,
                    statusOfResponse: quesStat,
                    category: ele?.mde_category?.mde_name,
                    subcategory: ele?.mde_subcategory?.mde_name
                }
            });
            let respData = {
                executorResponses: responsesList
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/fetchRejectedQuestions', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let typesOfAssessments = [{ name: 'General', value: 755020000 }, { name: 'Inherent Risk', value: 755020001 }, { name: 'Controls', value: 755020002 }];
    let checkerRejectedStatus = 755020005;
    let errorData = {};
    let url = baseUrl + "v9.1/mde_executorresponses?$expand=mde_Questionaire($select=mde_name)&$filter=_mde_assessmentunit_value eq " + assessmentUnit + " and mde_status eq " + checkerRejectedStatus;

    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        //console.log('fetchRejectedQuestions api error: ', error);
        //console.log('fetchRejectedQuestions api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let responsesList = [];
            //console.log("first rejected response:", resp[0]);

            resp?.forEach(ele => {
                let assmntType;
                typesOfAssessments.forEach(assessmentTypeEle => {
                    if (assessmentTypeEle?.value == ele?.mde_typeofassessment) {
                        assmntType = assessmentTypeEle.name;
                    }
                });
                responsesList.push({
                    questionnaireId: ele?._mde_questionaire_value,
                    questionnaireAccountGuid: ele?._mde_questionnaireaccounts_value,
                    questionnaireName: ele?.mde_Questionaire?.mde_name,
                    assessmentType: assmntType,
                    quesId: ele?._mde_questions_value,
                    responseId: ele?.mde_executorresponseid,
                    quesResponse: ele?.mde_userresponse == 'null' ? null : ele?.mde_userresponse,
                    designResponse: ele?.mde_designeffectivenessrating,
                    operatingResponse: ele?.mde_operatingeffectivenessrating,
                    // comments: ele?.mde_comments,
                    comments: ele?.mde_executorcomments,
                    quesDesc: ele?.mde_descriptionofthequestion,
                    commentHistory: ele?.mde_commenthistory?.split(','),
                    status: ele?.mde_status
                });
            });
            let respData = {
                rejectedQuestions: responsesList
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/fetchSupervisorRejectedQuestions', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let typesOfAssessments = [{ name: 'General', value: 755020000 }, { name: 'Inherent Risk', value: 755020001 }, { name: 'Controls', value: 755020002 }];
    let supervisorRejectedStatus = 755020003;
    let errorData = {};
    let url = baseUrl + "v9.1/mde_executorresponses?$expand=mde_Questionaire($select=mde_name)&$filter=_mde_assessmentunit_value eq " + assessmentUnit + " and mde_status eq " + supervisorRejectedStatus;
    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        //console.log('fetchSupervisorRejectedQuestions api error: ', error);
        //console.log('fetchSupervisorRejectedQuestions api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let responsesList = [];

            resp?.forEach(ele => {
                let assmntType;

                typesOfAssessments.forEach(assessmentTypeEle => {
                    if (assessmentTypeEle?.value == ele?.mde_typeofassessment) {
                        assmntType = assessmentTypeEle.name;
                    }
                });
                responsesList.push({
                    questionnaireId: ele?._mde_questionaire_value,
                    questionnaireAccountGuid: ele?._mde_questionnaireaccounts_value,
                    questionnaireName: ele?.mde_Questionaire?.mde_name,
                    assessmentType: assmntType,
                    quesId: ele?._mde_questions_value,
                    responseId: ele?.mde_executorresponseid,
                    quesResponse: ele?.mde_userresponse == 'null' ? null : ele?.mde_userresponse,
                    designResponse: ele?.mde_designeffectivenessrating,
                    operatingResponse: ele?.mde_operatingeffectivenessrating,
                    // comments: ele?.mde_comments,
                    comments: ele?.mde_executorcomments,
                    quesDesc: ele?.mde_descriptionofthequestion,
                    commentHistory: ele?.mde_commenthistory?.split(',')
                });
            });
            let respData = {
                rejectedQuestions: responsesList
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/fetchQuestionnaireName', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let questionnaire = decryptedRqst.questionnaireGuid;
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let questionnaireAccountGuid = decryptedRqst.questionnaireAccountGuid;
    let errorData = {};
    let url = baseUrl + "v9.1/mde_questionaires?$filter=mde_questionaireid eq " + questionnaire;
    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        //console.log('fetchQuestionnaireName api error: ', error);
        //console.log('fetchQuestionnaireName api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let questionaireName = resp[0]?.mde_name;
            let urlProgress = baseUrl + "v9.1/mde_questionaireaccountses?$select=mde_progress&$filter=mde_questionaireaccountsid eq " + questionnaireAccountGuid + " and _mde_assessmentunit_value eq " + assessmentUnit;
            let configProgress = { ...configObj, url: urlProgress, headers: headersOdata };
            httpntlm.get(configProgress, function success(error, response) {
                //console.log('fetchQuestionnaireName 2nd api error: ', error);
                //console.log('fetchQuestionnaireName 2nd api response: ', response);
                if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
                    let respProgress = (JSON.parse(response?.body))?.value;

                    let questionnaireProgress = respProgress[0]?.mde_progress;

                    let respData = {
                        questionnaireName: questionaireName,
                        questionnaireProgress: questionnaireProgress
                    };
                    return res.status(200).send({
                        'body': {
                            data: encrypt_value(respData),
                            error: null
                        }
                    });
                } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: 'Server Error'
                        }
                    });
                } else if (error) {
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: 'Server Error'
                        }
                    });
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/fetchExecutorResponseId', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let questionnaire = decryptedRqst.questionnaire;
    let questionId = decryptedRqst.questionId;
    let assessment = decryptedRqst.assessmentUnit;
    let errorData = {};
    let url = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + questionnaire + " and _mde_questions_value eq " + questionId + " and _mde_assessmentunit_value eq " + assessment;
    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        //console.log('fetchExecutorResponseId api error: ', error);
        //console.log('fetchExecutorResponseId api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;

            let responseId = resp[0].mde_executorresponseid;

            let respData = {
                responseId: responseId
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});
app.post('/fetchExecutorResponseIds', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let questionnaire = decryptedRqst.questionnaire;
    let questionIds = decryptedRqst.questionIds.map(x => `'${x}'`).toString();
    let assessment = decryptedRqst.assessmentUnit;
    let errorData = {};
    let url = `${baseUrl}v9.1/mde_executorresponses?$select=_mde_questions_value,mde_executorresponseid&$filter=_mde_questionaire_value eq ${questionnaire} 
    and _mde_assessmentunit_value eq ${assessment} 
    and Microsoft.Dynamics.CRM.In(PropertyName=@p1,PropertyValues=@p2)&@p1='mde_questions'&@p2=[${questionIds}]`;
    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        //console.log('fetchExecutorResponseId api error: ', error);
        //console.log('fetchExecutorResponseId api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;

            let quesresp = resp?.map(ele => {
                const item = { quesId: ele._mde_questions_value, respId: ele.mde_executorresponseid }
                return item;
            });

            let respData = {
                responseIds: quesresp
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});


app.post('/checkAllQuestionsReviewed', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let questionnaire = decryptedRqst.questionnaire;
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let isChecker = decryptedRqst.isChecker;
    let submittedStatus = '755020001';//submitted
    let rejectedStatus = '755020005';//checker rejected
    let errorData = {};

    let urlContactStatus = baseUrl + "v9.1/contacts?$filter=contactid eq " + decryptedRqst.contactguid;
    let configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };

    httpntlm.get(configContactStatus, function success(error, response) {
        //console.log('checkIfContactActivated api error: ', error);
        //console.log('checkIfContactActivated api response: ', response);

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            if (resp?.length > 0) {
                if (resp[0]?.statecode == 1) {
                    errorMsg = 'The Assossicated Assessment Entity has deactivated';
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: errorMsg
                        }
                    });
                } else {
                    let url = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + questionnaire + " and _mde_assessmentunit_value eq " + assessmentUnit;
                    let config = { ...configObj, url: url, headers: headersOdata };
                    httpntlm.get(config, function success(error, response) {
                        //console.log('checkAllQuestionsReviewed api error: ', error);
                        //console.log('checkAllQuestionsReviewed api response: ', response);
                        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
                            let resp = (JSON.parse(response?.body))?.value;
                            let respguids = [];
                            let rejectguids = [];
                            resp?.forEach(ele => {
                                if (ele?.mde_status == submittedStatus) {
                                    respguids.push({
                                        executorRespId: ele?.mde_executorresponseid,
                                        quesguid: ele?._mde_questions_value
                                    });
                                }
                                else if (ele?.mde_status == rejectedStatus) {
                                    rejectguids.push({
                                        executorRespId: ele?.mde_executorresponseid,
                                        quesguid: ele?._mde_questions_value
                                    });
                                }
                            });

                            let respData = {
                                responseguids: respguids,
                                rejectedguids: rejectguids
                            };
                            return res.status(200).send({
                                'body': {
                                    data: encrypt_value(respData),
                                    error: null
                                }
                            });
                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        } else if (error) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        }
                    });
                }
            } else {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });


});

app.post('/checkAllQuestionsSubmitted', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let errorData = {};
    let questionnaire = decryptedRqst.questionnaire;
    let assessmentUnit = decryptedRqst.assessmentUnit;
    let draftStatus;
    let rejectStatus;
    if (decryptedRqst.isChecker) {
        rejectStatus = '755020003';//rejected
        if (decryptedRqst.isResubmit) {
            draftStatus = '755020000';//draft
        }
        else {
            draftStatus = '755020001';//submitted
        }
    } else {
        draftStatus = '755020000';//draft
        if (decryptedRqst?.isMakerCheckerEnabled) {
            rejectStatus = '755020005';//checker rejected
        }
        else {
            rejectStatus = '755020003';//rejected
        }
    }

    let urlContactStatus = baseUrl + "v9.1/contacts?$filter=contactid eq " + decryptedRqst.contactguid;
    let configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };

    httpntlm.get(configContactStatus, function success(error, response) {
        //console.log('checkIfContactActivated api error: ', error);
        //console.log('checkIfContactActivated api response: ', response);

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            if (resp?.length > 0) {
                if (resp[0]?.statecode == 1) {
                    errorMsg = 'The Assossicated Assessment Entity has deactivated';
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: errorMsg
                        }
                    });
                } else {
                    let url = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + questionnaire + " and _mde_assessmentunit_value eq " + assessmentUnit;
                    let config = { ...configObj, url: url, headers: headersOdata };
                    httpntlm.get(config, function success(error, response) {
                        //console.log('checkAllQuestionsSubmitted api error: ', error);
                        //console.log('checkAllQuestionsSubmitted api response: ', response);
                        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
                            let resp = (JSON.parse(response?.body))?.value;
                            //console.log('checkAllQuestionsSubmitted api response: ', resp)
                            let typeOfQuestion = [{ name: 'dependent', value: 755020000 }, { name: 'independent', value: 755020001 }];
                            let respguids = [];
                            let naguids = [];
                            let rejectguids = [];
                            resp?.forEach(ele => {
                                if (ele?.mde_status == draftStatus && ele?.mde_userresponse) {
                                    respguids.push({
                                        executorRespId: ele?.mde_executorresponseid,
                                        quesguid: ele?._mde_questions_value,
                                        responseValue: ele?.mde_userresponse,
                                        commentHistory: ele?.mde_commenthistory,
                                        // comments: ele?.mde_comments
                                        comments: ele?.mde_executorcomments
                                    });
                                    // if (ele?.mde_typeofquestion == 755020001 && ele?.mde_userresponse == 'N/A') {
                                    if (ele?.mde_typeofquestion == 755020001 && ele?.mde_userresponse == BYPASS_QUESTION_RESPONSE_TEXT) {
                                        naguids.push(ele?._mde_questions_value);
                                    }
                                }
                                // else if (ele?.mde_status == rejectStatus && ele?.mde_userresponse) {
                                else if (ele?.mde_status == rejectStatus) {
                                    rejectguids.push({
                                        executorRespId: ele?.mde_executorresponseid,
                                        quesguid: ele?._mde_questions_value,
                                        responseValue: ele?.mde_userresponse,
                                        commentHistory: ele?.mde_commenthistory,
                                        // comments: ele?.mde_comments
                                        comments: ele?.mde_executorcomments
                                    });
                                }
                            });

                            let respData = {
                                responseguids: respguids,
                                notApplicableguids: naguids,
                                rejectedguids: rejectguids
                            };
                            return res.status(200).send({
                                'body': {
                                    data: encrypt_value(respData),
                                    error: null
                                }
                            });
                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        } else if (error) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        }
                    });
                }
            } else {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.get('/fetchAssessmentList', function (req, res, next) { })
//     let url = baseUrl + 'v9.1/accounts';
//     let config = { ...configObj, url: url, headers: headersOdata };
//     let errorData = {};
//     httpntlm.get(config, function success(error, response) {
//         //console.log('fetchAssessmentList api error: ', error);
//         //console.log('fetchAssessmentList api response: ', response);
//         if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
//             let resp = (JSON.parse(response?.body))?.value;
//             let assessmentList = resp?.map(ele => {
//                 return {
//                     assessmentUnitName: ele?.name,
//                     assessmentUnitValue: ele?.accountid
//                 }
//             });
//             let respData = {
//                 assessmentList: assessmentList
//             };

//             return res.status(200).send({
//                 'body': {
//                     data: encrypt_value(respData),
//                     error: null
//                 }
//             });
//         } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
//             return res.status(500).send({
//                 'body': {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         } else if (error) {
//             return error;
//         }
//     });
// });

app.post('/saveQuestionResponse', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let quesDesc = decryptedRqst.quesDesc;
    let actionType = '';
    let draftStatus;
    let comments = decryptedRqst?.comments;
    let commentHistory = decryptedRqst.commentHistory;
    let isMakerCheckerEnabled = decryptedRqst.isMakerCheckerEnabled;
    let executorResponse = decryptedRqst.executorResponse;
    let responseId = decryptedRqst.responseId;
    let errorData = {};

    let urlContactStatus = baseUrl + "v9.1/contacts?$filter=contactid eq " + decryptedRqst.contactguid;
    let configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };

    httpntlm.get(configContactStatus, function success(error, response) {
        //console.log('checkIfContactActivated api error: ', error);
        //console.log('checkIfContactActivated api response: ', response);

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            if (resp?.length > 0) {
                if (resp[0]?.statecode == 1) {
                    errorMsg = 'The Assossicated Assessment Entity has deactivated';
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: errorMsg
                        }
                    });
                } else {
                    let urlExeresp = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + decryptedRqst.quesnaireguid + " and _mde_questions_value eq " + decryptedRqst.quesguid + " and _mde_assessmentunit_value eq " + decryptedRqst.assessmentunitguid;
                    let config = { ...configObj, url: urlExeresp, headers: headersOdata };

                    httpntlm.get(config, function success(error, response) {
                        //console.log('fetchExecutorResponseId saveQuesResp api error: ', error);
                        //console.log('fetchExecutorResponseId saveQuesResp api response: ', response);
                        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
                            let resp = (JSON.parse(response?.body))?.value;
                            //console.log(resp);
                            if (resp) {
                                responseId = resp[0]?.mde_executorresponseid;
                            }
                            if (responseId) {
                                actionType = 'patch';
                                if (decryptedRqst.isResubmit) {
                                    if (decryptedRqst.isChecker) {
                                        //draftStatus = '755020001'; /* checker submitted */
                                        draftStatus = '755020000'; /* maker draft */
                                    } else {
                                        if (isMakerCheckerEnabled) {
                                            //draftStatus = '755020004'; /* maker submitted */
                                            // draftStatus = '755020000'; /* maker submitted */
                                            draftStatus = '755020004'; /* submitted by exe officer */
                                        } else {
                                            //draftStatus = '755020001'; /* submitted */
                                            // draftStatus = '755020001'; /* maker draft */
                                        }
                                    }
                                }
                                else if (decryptedRqst.isChecker || decryptedRqst.checkerApprovalStatus) {
                                    if (decryptedRqst.checkerApprovalStatus == 'approve') {
                                        draftStatus = '755020001'; /* checker approved/submitted */
                                    }
                                    else if (decryptedRqst.checkerApprovalStatus == 'reject') {
                                        draftStatus = '755020005'; /* checker rejected */
                                    }
                                    // else if (decryptedRqst?.executorResponse == 'N/A') {
                                    else if (decryptedRqst?.executorResponse == BYPASS_QUESTION_RESPONSE_TEXT) {
                                        draftStatus = '755020001'; /* checker approved/submitted */
                                    }
                                } else {
                                    draftStatus = '755020000'; /* maker draft */
                                }

                            } else {
                                actionType = 'post';
                                draftStatus = '755020000'; /* maker draft */
                            }

                            let assessmentType = decryptedRqst.assessmentType;
                            let selectedAssessmentValue;
                            let typesOfAssessments = [{ name: 'General', value: 755020000 }, { name: 'Inherent Risk', value: 755020001 }, { name: 'Controls', value: 755020002 }];
                            typesOfAssessments.forEach(ele => {
                                if (ele.name == assessmentType) {
                                    selectedAssessmentValue = ele?.value;
                                }
                            });
                            let questionType;
                            let typeOfQuestion = [{ name: 'dependent', value: 755020000 }, { name: 'independent', value: 755020001 }];
                            typeOfQuestion.forEach(ele => {
                                if (ele.name == decryptedRqst.quesType) {
                                    questionType = ele?.value;
                                }
                            });

                            if (actionType == 'patch') {
                                //console.log("patch req body:", decryptedRqst);
                                if (executorResponse && decryptedRqst.assessmentunitguid && decryptedRqst.quesnaireguid &&
                                    decryptedRqst.quesnaireaccountguid &&
                                    decryptedRqst.contactguid &&
                                    (
                                        decryptedRqst.isResubmit === true ||  // if resubmit, ignore draftStatus
                                        (!decryptedRqst.isResubmit && draftStatus) // if not resubmit, draftStatus required
                                    )
                                    && decryptedRqst.quesSubmitTime) {
                                    let rqstBodyPatch = {
                                        mde_userresponse: executorResponse, mde_status: draftStatus, mde_portalsynctime:
                                            decryptedRqst.quesSubmitTime,
                                        //mde_executorcomments: comments, 
                                        //mde_comments: comments, 
                                        //mde_commenthistory: commentHistory
                                    };
                                    if (comments && comments != '') {
                                        // rqstBodyPatch["mde_comments"] = comments;
                                        rqstBodyPatch["mde_executorcomments"] = comments;
                                    }
                                    if (decryptedRqst.isChecker && commentHistory && commentHistory != '') {
                                        rqstBodyPatch["mde_commenthistory"] = commentHistory;
                                        // rqstBodyPatch["mde_comments"] = comments;
                                        rqstBodyPatch["mde_executorcomments"] = comments;
                                    }
                                    //console.log('saveQues rqstbody patch: ', rqstBodyPatch);
                                    let url = baseUrl + "v9.1/mde_executorresponses(" + decryptedRqst.responseId + ")";
                                    let config = { ...configObj, url: url, body: JSON.stringify(rqstBodyPatch), headers: headers };
                                    //console.log(url)

                                    httpntlm.patch(config, function success(error, response) {
                                        //console.log('saveQuestionResponse api error: ', error);
                                        //console.log('saveQuestionResponse api response: ', response);
                                        let respData = {}
                                        if (response?.statusCode == 204) {
                                            respData['isDrafted'] = true;

                                            return res.status(200).send({
                                                'body': {
                                                    data: encrypt_value(respData),
                                                    error: null
                                                }
                                            });
                                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {

                                            let errorData = JSON.parse(response?.body);
                                            errorMsg = (errorData?.error?.message == 'The Assossicated Assessment Entity has deactivated') ? errorData.error.message : 'Server Error';

                                            return res.status(500).send({
                                                'body': {
                                                    data: null,
                                                    error: errorMsg
                                                }
                                            });
                                        } else if (error) {
                                            return res.status(500).send({
                                                'body': {
                                                    data: null,
                                                    error: errorMsg
                                                }
                                            });

                                        }
                                    });
                                }
                            } else {
                                if (executorResponse && decryptedRqst.assessmentunitguid && decryptedRqst.quesnaireguid && decryptedRqst.quesnaireaccountguid &&
                                    decryptedRqst.quesguid && decryptedRqst.contactguid &&
                                    (
                                        decryptedRqst.isResubmit === true ||  // if resubmit, ignore draftStatus
                                        (!decryptedRqst.isResubmit && draftStatus) // if not resubmit, draftStatus required
                                    )
                                    && decryptedRqst.quesSubmitTime && quesDesc && questionType && selectedAssessmentValue) {

                                    let rqstBody = {
                                        mde_userresponse: executorResponse,
                                        "mde_AssessmentUnit@odata.bind": "mde_assessmentunits(" + decryptedRqst.assessmentunitguid + ")",
                                        "mde_Questionaire@odata.bind": "mde_questionaires(" + decryptedRqst.quesnaireguid + ")",
                                        "mde_questionnaireaccounts@odata.bind": "mde_questionaireaccountses(" + decryptedRqst.quesnaireaccountguid + ")",
                                        "mde_Questions@odata.bind": "mde_questionses(" + decryptedRqst.quesguid + ")",
                                        "mde_PortalUser@odata.bind": "contacts(" + decryptedRqst.contactguid + ")",
                                        mde_status: draftStatus,
                                        mde_portalsynctime: decryptedRqst.quesSubmitTime,
                                        mde_descriptionofthequestion: quesDesc,
                                        mde_typeofquestion: questionType,
                                        mde_typeofassessment: selectedAssessmentValue,
                                        //mde_executorcomments: comments, 
                                        //mde_comments: comments, 
                                        //mde_commenthistory: commentHistory
                                    };
                                    if (comments && comments != '') {
                                        // rqstBody["mde_comments"] = comments;
                                        rqstBody["mde_executorcomments"] = comments;
                                    }
                                    if (decryptedRqst.isChecker && commentHistory && commentHistory != '') {
                                        rqstBodyPatch["mde_commenthistory"] = commentHistory;
                                        // rqstBody["mde_comments"] = comments;
                                        rqstBody["mde_executorcomments"] = comments;
                                    }
                                    //console.log('saveQues rqstbody post: ', rqstBody);
                                    let url = baseUrl + "v9.1/mde_executorresponses";
                                    //console.log(url);
                                    let config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };
                                    httpntlm.post(config, function success(error, response) {
                                        //console.log('saveQuestionResponse post api error: ', error);
                                        //console.log('saveQuestionResponse post api response: ', response);
                                        let respData = {}
                                        if (response?.statusCode == 204) {
                                            respData['isDrafted'] = true;

                                            return res.status(200).send({
                                                'body': {
                                                    data: encrypt_value(respData),
                                                    error: null
                                                }
                                            });
                                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                                            let errorData = JSON.parse(response?.body);
                                            errorMsg = (errorData?.error?.message == 'The Assossicated Assessment Entity has deactivated') ? errorData.error.message : 'Server Error';

                                            return res.status(500).send({
                                                'body': {
                                                    data: null,
                                                    error: errorMsg
                                                }
                                            });
                                        } else if (error) {
                                            return res.status(500).send({
                                                'body': {
                                                    data: null,
                                                    error: 'Server Error'
                                                }
                                            });
                                        }
                                    });
                                }
                            }
                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        } else if (error) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        }
                    });
                }
            } else {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });
});

app.post('/batchUpdateQuesResponses', function (req, res, next) {
     console.log('Received /batchUpdateQuesResponses request');

    let decryptedRqst = decrypt_value(req.body.rqstBody);
     console.log('Decrypted request:', decryptedRqst);
    let errorData = {};
    let reponsesguid = decryptedRqst.respguids;

    if (!reponsesguid || !Array.isArray(reponsesguid)) {
        console.error('Invalid or missing respguids in decrypted request');
        return res.status(400).send({ body: { data: null, error: 'Invalid request data' } });
    }

    let url = baseUrl + "v8.1/$batch";
    // console.log('Batch update URL:', url);
    let data = [];
    let index;

    for (let i = 0; i < reponsesguid.length; i++) {
        // console.log(`Processing respguid index ${i}:`, reponsesguid[i]);

        let payload = {};
        data.push('--batch_123456');
        data.push('Content-Type: multipart/mixed;boundary=changeset_BBB456');
        data.push('');

        data.push('--changeset_BBB456');
        data.push('Content-Type:application/http');
        data.push('Content-Transfer-Encoding:binary');
        index = i + 1;
        data.push('Content-ID:' + index);
        data.push('');
        data.push('PATCH ' + baseUrl + 'v8.1/mde_executorresponses(' + reponsesguid[i].id + ') HTTP/1.1');
        data.push('Content-Type:application/json;type=entry');
        data.push('');
        console.log(reponsesguid[i].checkerApprovalStatus);
        // Construct payload
        if (reponsesguid[i].isChecker && reponsesguid[i].checkerApprovalStatus && reponsesguid[i].checkerApprovalStatus === "reject") {
            let submitStatus = '755020005';
            payload["mde_userresponse"] = reponsesguid[i].executorResponse;
            payload["mde_status"] = submitStatus;
            console.log(`Payload for checker reject at index ${i}:`, payload);
        }

        // If mde_userresponse is null or undefined, omit it to avoid nulls in payload
        if (payload["mde_userresponse"] == null) {
            delete payload["mde_userresponse"];
        }

        data.push(JSON.stringify(payload));
    }

    // End of changeset and batch boundaries
    data.push('--changeset_BBB456--');
    data.push('--batch_123456--');

    let rqstBody = data.join('\r');
    // console.log('Constructed batch request body:', rqstBody);

    let config = { ...configObj, url: url, body: rqstBody, headers: headersBatchUpdate };
    // console.log('HTTP NTLM request config:', config);

    httpntlm.patch(config, function success(error, response) {
        // console.log('httpntlm.patch callback entered');

        if (error) {
            console.error('Error in httpntlm.patch:', error);
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

        // console.log('Response status code:', response?.statusCode);
        if (response?.statusCode == 200) {
            const respData = { isUpdated: true };
            // console.log('Batch update successful');
            return res.status(200).send({
                body: {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if ([400, 401, 403, 500].includes(response?.statusCode)) {
            let respBody = response?.body;
            // console.log('Error response body:', respBody);

            let errorIdx = respBody?.indexOf('{"error":');
            let respEndIdx = respBody?.lastIndexOf('--changesetresponse');
            // console.log('Error indexes:', { errorIdx, respEndIdx });
            let errorData = { error: { message: "" } };
            if (respBody && errorIdx !== -1 && respEndIdx !== -1 && respBody.substring(errorIdx, respEndIdx - 1)) {
                try {
                    errorData = JSON.parse(respBody.substring(errorIdx, respEndIdx));
                    console.log('Parsed error data:', errorData);
                } catch (parseErr) {
                    console.error('Failed to parse error data:', parseErr);
                }
            }

            // Check known error messages explicitly
            let errorMsg;
            if (errorData?.error?.message === 'The Assossicated Assessment Entity has deactivated') {
                errorMsg = errorData.error.message;
            } else if (errorData?.error?.message === 'Response is null please Resubmit data.') {
                errorMsg = 'Response is null, please resubmit data - check your payload for missing fields.';
                // console.warn('Specific error encountered: Response is null');
                // console.log('Outgoing payload was:', rqstBody); // Log full payload for debugging
            } else {
                errorMsg = 'Server Error';
            }

            console.log('Sending error response:', errorMsg);
            return res.status(500).send({
                body: {
                    data: null,
                    error: errorMsg
                }
            });
        } else {
            console.error('Unexpected status code:', response?.statusCode);
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });

});
app.post('/submitQuesResponses', async function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    // console.log("submitQuesResponses",decryptedRqst)
    let errorData = {};
    let submitStatus;
    let assessmentUnit = req.user?.assessmentUnitValue;


    if (decryptedRqst.isMakerCheckerEnabled) {
        submitStatus = '755020004';//maker submitted
    } else {
        submitStatus = '755020001';//submitted
    }

    if (decryptedRqst.isChecker && decryptedRqst.isResubmit) {
        submitStatus = '755020001';//submitted
    }

    let isDeactivated = false;

    let patchRequests = [];
    // let reponsesguid = decryptedRqst.respguids;
    //updating batch in chunks as dataverse batch api has limitations of changeset=100
    const chunkSize = 100;
    let allguid = decryptedRqst.respguids;
    let chunks = [];
    for (let i = 0; i < allguid.length; i += chunkSize) {
        const chunk = allguid.slice(i, i + chunkSize);
        chunks.push(chunk);
    }
    let allChunks = chunks.length;
    //console.log("chunks:", allChunks)
    // let updatedChunks = 0;
    for (k = 0; k < chunks.length; k++) {
        //console.log("updating batch:", k)
        let url = baseUrl + "v8.1/$batch";
        let data = [];
        let index;
        let reponsesguid = chunks[k];
        for (i = 0; i < reponsesguid.length; i++) {
            let executorResponse = reponsesguid[i];

            //check executor response id
            let uri = baseUrl + `v9.1/mde_executorresponses?$select=mde_executorresponseid,mde_name,createdon&$filter=(mde_executorresponseid eq ${executorResponse?.id} and _mde_assessmentunit_value eq ${assessmentUnit})&$orderby=mde_name asc`
            let cfg = { ...configObj, url: uri, headers: headersOdata };
            let exeResponse = await httpntlmGetAsync(cfg);
            let exeResponseFound = exeResponse?.statusCode === 200;

            if (!exeResponseFound) {
                return res.status(403).send({
                    'body': {
                        data: null,
                        error: 'Executor response id not found'
                    }
                });
            }


            let payload = {};

            data.push('--batch_123456');
            data.push('Content-Type: multipart/mixed;boundary=changeset_BBB456');
            data.push('');

            data.push('--changeset_BBB456');
            data.push('Content-Type:application/http');
            data.push('Content-Transfer-Encoding:binary');
            index = i + 1;
            data.push('Content-ID:' + index);
            data.push('');
            data.push('PATCH ' + baseUrl + 'v8.1/mde_executorresponses(' + executorResponse?.id + ') HTTP/1.1');
            data.push('Content-Type:application/json;type=entry');
            data.push('');

            //data.push('{ "mde_status": "' + submitStatus + '" }');
            payload["mde_status"] = submitStatus;

            if (executorResponse?.commentHistory && executorResponse?.commentHistory != '') {
                const overrideComments = '';
                payload["mde_commenthistory"] = executorResponse?.commentHistory;
                // payload["mde_comments"] = overrideComments;
                payload["mde_executorcomments"] = overrideComments;

            }

            data.push(JSON.stringify(payload));
            console.log("payload ",payload)

        }
        //end of changeset
        data.push('--changeset_BBB456--');
        //end of batch
        data.push('--batch_123456--');

        let rqstBody = data.join('\r');
        let config = { ...configObj, url: url, body: rqstBody, headers: headersBatchUpdate };

        patchRequests.push(httpntlmPatchAsync(config));

    }


    Promise.all(patchRequests)
        .then(executedResponses => {
            let respData = {};
            let successChunks = 0;
            let failedChunks = 0;
            let errorMsg;
            executedResponses.forEach(response => {
                if (response?.statusCode == 200) {
                    successChunks++;
                }
                else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                    failedChunks++;

                    let respBody = response?.body;
                    let errorIdx = respBody.indexOf('{"error":');
                    let respEndIdx = respBody.lastIndexOf('--changesetresponse');
                    console.log('error batch: ', respBody);
                    let errorData = { error: { message: "" } };
                    if (respBody && errorIdx && respEndIdx && respBody.substring(errorIdx, respEndIdx - 1)) {
                        errorData = JSON.parse(respBody.substring(errorIdx, respEndIdx));
                    }
                    //errorMsg = (errorData?.error?.message == 'The Assossicated Assessment Entity has deactivated') ? errorData.error.message : 'Server Error';
                    errorMsg = errorData?.error?.message;
                    console.log(errorMsg);
                    if (errorMsg == 'The Assossicated Assessment Entity has deactivated') {
                        console.log("deactivated")
                        isDeactivated = true;
                    }

                }
                else {
                    failedChunks++;
                }
            })
            if (allChunks == successChunks && failedChunks == 0) {
                respData['isCompleted'] = true;
                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            }
            else if (failedChunks > 0) {
                console.log("server error 500")
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: isDeactivated ? errorMsg : errorMsg
                    }
                });
            }
            else {
                console.log("500 in backend")
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        })
        .catch(error => {
            console.log("Error:", error);
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        })

    return;

    // httpntlm.patch(config, function success(error, response) {
    //     let respData = {};
    //     if (response?.statusCode == 200) {
    //         respData['isCompleted'] = true;
    //         return res.status(200).send({
    //             'body': {
    //                 data: encrypt_value(respData),
    //                 error: null
    //             }
    //         });
    //     } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
    //         let respBody = response?.body;
    //         let errorIdx = respBody.indexOf('{"error":');
    //         let respEndIdx = respBody.lastIndexOf('--changesetresponse');
    //         let errorData = { error: { message: "" } };
    //         if (respBody && errorIdx && respEndIdx && respBody.substring(errorIdx, respEndIdx - 1)) {
    //             errorData = JSON.parse(respBody.substring(errorIdx, respEndIdx));
    //         }
    //         errorMsg = (errorData?.error?.message == 'The Assossicated Assessment Entity has deactivated') ? errorData.error.message : 'Server Error';
    //         return res.status(500).send({
    //             'body': {
    //                 data: null,
    //                 error: errorMsg
    //             }
    //         });
    //     } else if (error) {
    //         return res.status(500).send({
    //             'body': {
    //                 data: null,
    //                 error: errorMsg
    //             }
    //         });
    //         return error;
    //     }
    // });
});

app.post('/saveQuestionnaire', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let errorData = {};
    let urlContactStatus = baseUrl + "v9.1/contacts?$filter=contactid eq " + decryptedRqst.contactguid;
    let configContactStatus = { ...configObj, url: urlContactStatus, headers: headersOdata };

    httpntlm.get(configContactStatus, function success(error, response) {
        //console.log('checkIfContactActivated api error: ', error);
        //console.log('checkIfContactActivated api response: ', response);

        if (response?.statusCode == 200 || response?.statusCode == 201 || response?.statusCode == 204) {
            let resp = (JSON.parse(response?.body))?.value;
            if (resp?.length > 0) {
                if (resp[0]?.statecode == 1) {
                    errorMsg = 'The Assossicated Assessment Entity has deactivated';
                    return res.status(500).send({
                        'body': {
                            data: null,
                            error: errorMsg
                        }
                    });
                } else {
                    let submitStatus;
                    if (decryptedRqst.isChecker) {
                        if (decryptedRqst.isResubmit) {
                            submitStatus = '755020001';//submitted
                        }
                        else {
                            if (decryptedRqst.isAllApproved) {
                                submitStatus = '755020001';//submitted
                            } else {
                                submitStatus = '755020005';//checker rejected
                            }
                        }
                    } else {
                        if (decryptedRqst.isMakerCheckerEnabled) {
                            submitStatus = '755020004';//maker submitted
                        } else {
                            submitStatus = '755020001';//submitted
                        }
                    }
                    let progess = 100;
                    let rqstBody = {
                        "mde_AssessmentUnit@odata.bind": "mde_assessmentunits(" + decryptedRqst.assessmentunitguid + ")",
                        "mde_Questionaire@odata.bind": "mde_questionaires(" + decryptedRqst.quesnaireguid
                            + ")", "modifiedby@odata.bind": "contacts(" + decryptedRqst.contactguid + ")",
                        mde_questionairestatus: submitStatus,
                        mde_progress: progess, modifiedon: decryptedRqst.submitTime, mde_bulkreject: false
                    };

                    let url = baseUrl + "v9.1/mde_questionaireaccountses(" + decryptedRqst.questionnaireAccountGuid + ")";
                    let config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };

                    httpntlm.patch(config, function success(error, response) {
                        //console.log('saveQuestionnaire api error: ', error);
                        //console.log('saveQuestionnaire api response: ', response);
                        let respData = {}
                        if (response?.statusCode == 204) {
                            respData['isSubmitted'] = true;

                            return res.status(200).send({
                                'body': {
                                    data: encrypt_value(respData),
                                    error: null
                                }
                            });
                        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        } else if (error) {
                            return res.status(500).send({
                                'body': {
                                    data: null,
                                    error: 'Server Error'
                                }
                            });
                        }
                    });
                }
            } else {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

    });

});

app.post('/updateQuestionnaireProgress', function (req, res, next) {

    let decryptedRqst;
    try {
        decryptedRqst = decrypt_value(req.body.rqstBody);
    } catch (err) {
        console.error('Failed to decrypt request body:', err);
        return res.status(400).send({ body: { data: null, error: 'Invalid encrypted request' } });
    }

    let errorData = {};
    let isChecker = decryptedRqst.isChecker;
    let submitStatus = isChecker ? '755020004' : '755020000';
    let isResubmit = decryptedRqst.isResubmit;

    if (decryptedRqst.progress == 100) {
        if (isResubmit) {
            submitStatus = '755020001';
        } else if (isChecker) {
            submitStatus = '755020001';
        } else {
            submitStatus = '755020000';
        }
    }
    // console.log('Determined submitStatus:', submitStatus);

    let rqstBody;
    if (isResubmit && decryptedRqst.progress < 100) {
        rqstBody = {
            "mde_AssessmentUnit@odata.bind": "mde_assessmentunits(" + decryptedRqst.assessmentunitguid + ")",
            "mde_Questionaire@odata.bind": "mde_questionaires(" + decryptedRqst.quesnaireguid + ")",
            "modifiedby@odata.bind": "contacts(" + decryptedRqst.contactguid + ")",
            mde_progress: decryptedRqst.progress,
            modifiedon: decryptedRqst.submitTime
        };
    } else {
        rqstBody = {
            "mde_AssessmentUnit@odata.bind": "mde_assessmentunits(" + decryptedRqst.assessmentunitguid + ")",
            "mde_Questionaire@odata.bind": "mde_questionaires(" + decryptedRqst.quesnaireguid + ")",
            "modifiedby@odata.bind": "contacts(" + decryptedRqst.contactguid + ")",
            // mde_questionairestatus: submitStatus,
            mde_progress: decryptedRqst.progress,
            modifiedon: decryptedRqst.submitTime
        };
    }
    // console.log('Constructed request body:', rqstBody);

    let url = baseUrl + "v9.1/mde_questionaireaccountses(" + decryptedRqst.questionnaireAccountGuid + ")";
    // console.log('PATCH request URL:', url);

    let config = {
        ...configObj,
        url: url,
        body: JSON.stringify(rqstBody),
        headers: headers
    };
    // console.log('HTTP NTLM patch config:', config);

    httpntlm.patch(config, function success(error, response) {
        // console.log('httpntlm.patch callback entered');
        if (error) {
            console.error('HTTP NTLM patch error:', error);
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        }

        // console.log('Response status code:', response?.statusCode);
        // console.log('Response body:', response?.body);

        if (response?.statusCode == 204) {
            // console.log('Update successful');
            let respData = { isUpdated: true };
            return res.status(200).send({
                body: {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if ([400, 401, 403, 500].includes(response?.statusCode)) {
            console.warn('Received error status code:', response.statusCode);
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else {
            console.warn('Unexpected status or no response:', response?.statusCode);
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});


// app.post('/uploadFile', async function (req, res, next) {
//     let decryptedRqst = decrypt_value(req.body.rqstBody);
//     let errorData = {};
//     let assessmentUnit = req.user?.assessmentUnitValue

//     let subjectId = decryptedRqst.subjectId;
//     let filename = decryptedRqst.filename;

//     let responseguid = decryptedRqst.responseguid;
//     let documentBody = decryptedRqst.documentBody;
//     let notesType = decryptedRqst.notesType;

//     let rqstBody;

//     if (notesType == 'quesNotes') {
//         //check question
//         let uri = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + responseguid + " and _mde_assessmentunit_value eq " + assessmentUnit;
//         let cfg = { ...configObj, url: uri, headers: headersOdata };
//         const quesRes = await httpntlmGetAsync(cfg);
//         let quesFound = quesRes?.statusCode === 200;

//         if (!responseguid || !quesFound) {
//             return res.status(403).send({
//                 'body': {
//                     data: null,
//                     error: 'Question not found'
//                 }
//             });
//         }
//         rqstBody = {
//             subject: "Notes for Ques: " + subjectId,
//             filename: filename,
//             "objectid_mde_executorresponse@odata.bind": "/mde_executorresponses(" + responseguid + ")",
//             documentbody: documentBody
//         };

//     } else if (notesType == 'cases') {
//         //check incidentid

//         let uri = baseUrl + `v9.1/incidents?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and incidentid eq ${responseguid} and $orderby=createdon desc`

//         let cfg = { ...configObj, url: uri, headers: headersOdata };
//         const incRes = await httpntlmGetAsync(cfg);
//         let incResFound = incRes?.statusCode === 200;

//         if (!incResFound || !incidentId) {
//             return res.status(403).send({
//                 'body': {
//                     data: null,
//                     error: 'Incident not found'
//                 }
//             });
//         }

//         rqstBody = {
//             subject: "Attachment for Cases: " + subjectId,
//             filename: filename,
//             "objectid_incident@odata.bind": "/incidents(" + responseguid + ")",
//             documentbody: documentBody
//         };
//         // url = baseUrl + `v9.1/annotations?$select=subject,notetext,filename,annotationid,overriddencreatedon,_ownerid_value,modifiedon,_modifiedonbehalfby_value,_modifiedby_value,isdocument,filesize,createdon,_createdonbehalfby_value,_createdby_value,documentbody&$expand=objectid_incident($select=incidentid)&$filter=(objectid_incident/_mde_assessmentunit_value eq ${assesmentUnit} and objectid_incident/incidentid eq ${responseguid})&$orderby=subject asc`
//     } else if (notesType == 'actionitem') {
//         //check action item
//         let uri = baseUrl + `v9.1/mde_actionitems?$expand=
//     mde_Category($select=mde_name),
//     mde_ActionCategory($select=mde_name),
//     mde_ActionItemName($select=mde_name)
// &$filter=mde_actionitemid eq ${responseguid}  and _mde_assessmententity_value eq ${assessmentUnit}`
//         let cfg = { ...configObj, url: uri, headers: headersOdata };
//         const actionitemResponse = await httpntlmGetAsync(cfg);
//         let actionItemFound = actionitemResponse?.statusCode === 200;

//         if (!actionitemID || !actionItemFound) {
//             return res.status(403).send({
//                 'body': {
//                     data: null,
//                     error: 'Action Item not found'
//                 }
//             });
//         }

//         rqstBody = {
//             subject: "Attachment for Action Item: " + subjectId,
//             filename: filename,
//             "objectid_mde_actionitem@odata.bind": "/mde_actionitems(" + responseguid + ")",
//             documentbody: documentBody
//         };
//         // url = baseUrl + `v9.1/annotations?$select=subject,notetext,filename,annotationid,overriddencreatedon,_ownerid_value,modifiedon,_modifiedonbehalfby_value,_modifiedby_value,isdocument,filesize,createdon,_createdonbehalfby_value,_createdby_value,documentbody&$expand=objectid_mde_actionitem($select=mde_actionitemid)&$filter=(objectid_mde_actionitem/_mde_assessmententity_value eq ${assesmentUnit} and objectid_mde_actionitem/mde_actionitemid eq ${responseguid})&$orderby=subject asc`
//     }
//     let url = baseUrl + "v9.1/annotations";

//     let config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headersFileUpload };

//     httpntlm.post(config, function success(error, response) {
//         //console.log('uploadFile api error: ', error);
//         //console.log('uploadFile api response: ', response);
//         let respData = {}
//         if (response?.statusCode == 201) {
//             respData['isUploaded'] = true;

//             return res.status(200).send({
//                 'body': {
//                     data: encrypt_value(respData),
//                     error: null
//                 }
//             });
//         } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
//             return res.status(500).send({
//                 'body': {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         } else if (error) {
//             return error;
//         }
//     });
// });

// Start for delete Attachments

app.post('/uploadFile', async function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let assessmentUnit = req.user?.assessmentUnitValue;

        let subjectId = decryptedRqst.subjectId;
        let filename = decryptedRqst.filename;

        let responseguid = decryptedRqst.responseguid;
        let documentBody = decryptedRqst.documentBody;
        let notesType = decryptedRqst.notesType;

        // CRM expects plain base64: drop a leading "data:<type>;base64," if the client sent it
        if (typeof documentBody === 'string') {
            documentBody = documentBody.replace(/^data:[^;,]*;base64,/i, '');
        }

        if (!responseguid || !filename || !documentBody || !notesType) {
            return res.status(400).send({
                body: { data: null, error: 'Missing required fields' }
            });
        }

        let rqstBody;

        if (notesType === 'quesNotes') {
            // check question exists
            let uri = baseUrl + `v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq ${responseguid} and _mde_assessmentunit_value eq ${assessmentUnit}`;
            let cfg = { ...configObj, url: uri, headers: headersOdata };
            let quesRes = await httpntlmGetAsync(cfg);
            let quesFound = quesRes?.statusCode === 200;

            if (!quesFound) {
                return res.status(403).send({
                    body: { data: null, error: 'Question not found' }
                });
            }

            rqstBody = {
                subject: `Notes for Ques: ${subjectId}`,
                filename: filename,
                "objectid_mde_executorresponse@odata.bind": `/mde_executorresponses(${responseguid})`,
                documentbody: documentBody
            };

        } else if (notesType === 'cases') {
            // check incident exists
            let uri = baseUrl + `v9.1/incidents?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and incidentid eq ${responseguid} &$orderby=createdon desc`;
            let cfg = { ...configObj, url: uri, headers: headersOdata };
            let incRes = await httpntlmGetAsync(cfg);
            let incResFound = incRes?.statusCode === 200;

            if (!incResFound) {
                return res.status(403).send({
                    body: { data: null, error: 'Incident not found' }
                });
            }

            rqstBody = {
                subject: `Attachment for Cases: ${subjectId}`,
                filename: filename,
                "objectid_incident@odata.bind": `/incidents(${responseguid})`,
                documentbody: documentBody
            };

        } else if (notesType === 'actionitem') {
            // check action item exists
            let uri = baseUrl + `v9.1/mde_actionitems?$expand=mde_Category($select=mde_name),mde_ActionCategory($select=mde_name),mde_ActionItemName($select=mde_name)&$filter=mde_actionitemid eq ${responseguid} and _mde_assessmententity_value eq ${assessmentUnit}`;
            let cfg = { ...configObj, url: uri, headers: headersOdata };
            let actionitemResponse = await httpntlmGetAsync(cfg);
            let actionItemFound = actionitemResponse?.statusCode === 200;

            if (!actionItemFound) {
                return res.status(403).send({
                    body: { data: null, error: 'Action Item not found' }
                });
            }

            rqstBody = {
                subject: `Attachment for Action Item: ${subjectId}`,
                filename: filename,
                "objectid_mde_actionitem@odata.bind": `/mde_actionitems(${responseguid})`,
                documentbody: documentBody
            };

        } else {
            return res.status(400).send({
                body: { data: null, error: 'Invalid notesType' }
            });
        }

        let url = baseUrl + "v9.1/annotations";

        let config = {
            ...configObj,
            url: url,
            body: JSON.stringify(rqstBody),
            headers: headersFileUpload
        };
        httpntlm.post(config, function success(error, response) {
            if (response?.statusCode == 201) {
                let respData = { isUploaded: true };
                return res.status(200).send({
                    body: { data: encrypt_value(respData), error: null }
                });
            } else if ([400, 401, 403, 413, 500].includes(response?.statusCode)) {
                return res.status(500).send({
                    body: { data: null, error: 'Server Error' }
                });
            } else if (error) {
                console.error('uploadFile api error:', error);
                return res.status(500).send({
                    body: { data: null, error: 'Internal Server Error' }
                });
            } else {
                console.warn('Unexpected response:', response);
                console.log(error)
                return res.status(500).send({
                    body: { data: null, error: 'Unexpected Dynamics response' }
                });
            }
        });

    } catch (err) {
        console.error('uploadFile exception:', err);
        return res.status(500).send({
            body: { data: null, error: 'Unexpected Error' }
        });
    }
});

// app.post('/deleteFile', async function (req, res, next) {
//     let decryptedRqst = decrypt_value(req.body.rqstBody);
//     let responseguid = decryptedRqst.responseguid;
//     let assesmentUnit = req.user?.assessmentUnitValue

//     //check action item
//     let uri = baseUrl + `v9.1/mde_actionitems?$expand=
//     mde_Category($select=mde_name),
//     mde_ActionCategory($select=mde_name),
//     mde_ActionItemName($select=mde_name)
//     &$filter=_mde_actionplan_value eq ${responseguid} and _mde_assessmententity_value eq ${assesmentUnit}`

//     let cfg = { ...configObj, url: uri, headers: headersOdata };
//     const actionitemResponse = await httpntlmGetAsync(cfg);
//     let actionItemFound = actionitemResponse?.statusCode === 200;

//     let quesFound = false;
//     if (!actionitemResponse) {
//         //check question
//         let uri = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + responseguid + " and _mde_assessmentunit_value eq " + assesmentUnit;
//         let cfg = { ...configObj, url: uri, headers: headersOdata };
//         const quesRes = await httpntlmGetAsync(cfg);
//         quesFound = quesRes?.statusCode === 200;      

//     }
//     if (actionItemFound || quesFound) {
//         let respData = {}
//         let errorData = {};
//         let url = baseUrl + `v9.1/annotations?$select=annotationid&$filter=_objectid_value eq ${responseguid}`;
//         let config = { ...configObj, url: url, headers: headersOdata };
//         httpntlm.get(config, function success(error, response) {
//             //console.log('deleteFile api error: ', error);
//             //console.log('deleteFile api response: ', response);
//             if (response?.statusCode == 200) {
//                 let resp = (JSON.parse(response?.body))?.value;

//                 if (resp?.length > 0) {
//                     let delUrl = baseUrl + `v9.1/annotations(${resp[0]?.annotationid})`;
//                     let config = { ...configObj, url: delUrl, headers: headersOdata };
//                     httpntlm.delete(config, function success(error, response) {
//                         //console.log('deleteFile delete api error: ', error);
//                         //console.log('deleteFile delete api response: ', response);
//                         let respData = {}
//                         if (response?.statusCode == 204) {
//                             respData['isDeleted'] = true;

//                             return res.status(200).send({
//                                 'body': {
//                                     data: encrypt_value(respData),
//                                     error: null
//                                 }
//                             });
//                         } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
//                             return res.status(500).send({
//                                 'body': {
//                                     data: null,
//                                     error: 'Server Error'
//                                 }
//                             });
//                         } else if (error) {
//                             return error;
//                         }
//                     });
//                 } else {
//                     errorData.errMsg = 'Did not find the annotation id to delete.';
//                     return res.status(200).send({
//                         'body': {
//                             data: encrypt_value(respData),
//                             error: errorData
//                         }
//                     });
//                 }
//             } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 403) {
//                 errorData.errMsg = 'Server Error';
//                 return res.status(500).send({
//                     'body': {
//                         data: null,
//                         error: errorData
//                     }
//                 });
//             } else if (error) {
//                 return error;
//             }
//         });
//     }else{
//          return res.status(403).send({
//                     'body': {
//                         data: null,
//                         error: "Question/Action item not found"
//                     }
//                 });
//     }
// });

app.post('/deleteFile', async function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let responseguid = decryptedRqst.responseguid;
        let assessmentUnit = req.user?.assessmentUnitValue;

        if (!responseguid) {
            return res.status(400).send({ body: { data: null, error: "Missing responseguid" } });
        }

        // Check action item
        let uriAction = baseUrl + `v9.1/mde_actionitems?$expand=mde_Category($select=mde_name),mde_ActionCategory($select=mde_name),mde_ActionItemName($select=mde_name)&$filter=_mde_actionplan_value eq ${responseguid} and _mde_assessmententity_value eq ${assessmentUnit}`;
        let cfgAction = { ...configObj, url: uriAction, headers: headersOdata };
        let actionitemResponse = await httpntlmGetAsync(cfgAction);
        let actionItemFound = actionitemResponse?.statusCode === 200;

        let quesFound = false;

        // If action item not found, check question
        if (!actionItemFound) {
            let uriQues = baseUrl + "v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq " + responseguid + " and _mde_assessmentunit_value eq " + assessmentUnit;
            let cfgQues = { ...configObj, url: uriQues, headers: headersOdata };
            let quesRes = await httpntlmGetAsync(cfgQues);
            quesFound = quesRes?.statusCode === 200;
        }

        if (!(actionItemFound || quesFound)) {
            return res.status(403).send({ body: { data: null, error: "Question/Action item not found" } });
        }

        // Find annotation ID of the file to delete
        let urlAnnotations = baseUrl + `v9.1/annotations?$select=annotationid&$filter=_objectid_value eq ${responseguid}`;
        let configAnnotations = { ...configObj, url: urlAnnotations, headers: headersOdata };
        let annotationsResponse = await httpntlmGetAsync(configAnnotations);

        if (annotationsResponse?.statusCode !== 200) {
            return res.status(500).send({ body: { data: null, error: "Server Error fetching annotations" } });
        }

        let annotations = JSON.parse(annotationsResponse.body)?.value;

        if (!annotations || annotations.length === 0) {
            return res.status(200).send({
                body: {
                    data: null,
                    error: { errMsg: "Did not find the annotation id to delete." }
                }
            });
        }

        let annotationId = annotations[0].annotationid;

        // Delete the annotation
        let delUrl = baseUrl + `v9.1/annotations(${annotationId})`;
        let configDelete = { ...configObj, url: delUrl, headers: headersOdata };
        let deleteResponse = await httpntlmDeleteAsync(configDelete);

        if (deleteResponse?.statusCode === 204) {
            return res.status(200).send({
                body: {
                    data: encrypt_value({ isDeleted: true }),
                    error: null
                }
            });
        } else if ([400, 401, 403, 413, 500].includes(deleteResponse?.statusCode)) {
            return res.status(500).send({ body: { data: null, error: "Server Error deleting file" } });
        } else {
            return res.status(500).send({ body: { data: null, error: "Unknown server response" } });
        }

    } catch (error) {
        console.error('deleteFile error:', error);
        return res.status(500).send({ body: { data: null, error: "Internal Server Error" } });
    }
});
// Promisify httpntlm.delete
function httpntlmDeleteAsync(config) {
    return new Promise((resolve, reject) => {
        httpntlm.delete(config, (error, response) => {
            if (error) reject(error);
            else resolve(response);
        });
    });
}
app.get('/fetcUserGuidance', function (req, res, next) {
    let url = baseUrl + 'v9.1/mde_userguideconfigurations';
    let errorData = {};
    let config = { ...configObj, url: url, headers: headersOdata };
    httpntlm.get(config, function success(error, response) {
        //console.log('fetcUserGuidance api error: ', error);
        //console.log('fetcUserGuidance api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let userGuidanceList = resp?.map(ele => {
                return {
                    isArabic: ele?.mde_language == 755020000 ? false : true,
                    fileName: ele?.mde_name,
                    userGuidanceId: ele?.mde_userguideconfigurationid
                }
            });
            let respData = {
                userGuidanceList: userGuidanceList
            };

            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});
app.post('/fetchUploadedFile', async function (req, res, next) {
    try {
        const decryptedRqst = decrypt_value(req.body.rqstBody);
        const { responseguid, type: reqType, isDownload, isMultipleFiles, annotationId } = decryptedRqst;
        const assessmentUnit = req.user?.assessmentUnitValue;
        console.log(decryptedRqst)
        if (!responseguid || !reqType || !assessmentUnit) {
            return res.status(400).send({
                body: {
                    data: null,
                    error: 'Missing required parameters'
                }
            });
        }

        let incFound = false;
        let quesFound = false;
        let actionItemFound = false;
        let userGuidanceFound = false;

        if (reqType === 'incident') {
            // Wrap GUIDs with single quotes and separate query options
            const filter = `_mde_assessmentunit_value eq '${assessmentUnit}' and incidentid eq '${responseguid}'`;
            const uri = `${baseUrl}v9.1/incidents?$filter=${encodeURIComponent(filter)}&$orderby=createdon desc`;
            const cfg = { ...configObj, url: uri, headers: headersOdata };

            const incRes = await httpntlmGetAsync(cfg);
            incFound = incRes?.statusCode === 200;
            // Optionally, you might want to check response body content here
        } else if (reqType === 'actionitem') {
            const filter = `mde_actionitemid eq '${responseguid}' and _mde_assessmententity_value eq '${assessmentUnit}'`;
            const expand = [
                'mde_Category($select=mde_name)',
                'mde_ActionCategory($select=mde_name)',
                'mde_ActionItemName($select=mde_name)',
            ].join(',');

            const uri = `${baseUrl}v9.1/mde_actionitems?$expand=${encodeURIComponent(expand)}&$filter=${encodeURIComponent(filter)}`;
            const cfg = { ...configObj, url: uri, headers: headersOdata };

            const actionitemResponse = await httpntlmGetAsync(cfg);
            actionItemFound = actionitemResponse?.statusCode === 200;
        } else if (reqType === 'question') {
            const filter = `_mde_questionaire_value eq '${responseguid}' and _mde_assessmentunit_value eq '${assessmentUnit}'`;
            const uri = `${baseUrl}v9.1/mde_executorresponses?$filter=${encodeURIComponent(filter)}`;
            const cfg = { ...configObj, url: uri, headers: headersOdata };

            const quesRes = await httpntlmGetAsync(cfg);
            quesFound = quesRes?.statusCode === 200;
        } else if (reqType === 'userguidance') {
            userGuidanceFound = true;
        } else {
            // Unknown type
            return res.status(400).send({
                body: {
                    data: null,
                    error: 'Invalid request type'
                }
            });
        }

        if (incFound || quesFound || actionItemFound || userGuidanceFound) {
            // Fetch annotations based on related object
            let annotationFilter = `_objectid_value eq '${responseguid}'`;
            if (annotationId) {
                annotationFilter = `_objectid_value eq '${responseguid}' and annotationid eq '${annotationId}'`;
            }
            const annotationsUrl = `${baseUrl}v9.1/annotations?$filter=${encodeURIComponent(annotationFilter)}`;
            const config = { ...configObj, url: annotationsUrl, headers: headersFileUpload };
            // console.log(config.url)
            const annotationRes = await httpntlmGetAsync(config);
            // console.log(annotationRes)
            if (annotationRes?.statusCode !== 200) {
                return res.status(500).send({
                    body: {
                        data: null,
                        error: 'Failed to fetch uploaded files'
                    }
                });
            }

            let annotations;
            try {
                annotations = JSON.parse(annotationRes.body)?.value;
            } catch (e) {
                console.error('Error parsing annotation response:', e);
                return res.status(500).send({
                    body: {
                        data: null,
                        error: 'Failed to parse server response'
                    }
                });
            }

            if (isMultipleFiles) {
                // Return all files as array
                const respData = annotations.map(ann => {
                    // console.log(ann)
                    const fileObj = {
                        filename: ann.filename,
                        filesize: ann.filesize,
                        mimetype: ann.mimetype,
                        ownername: ann["_ownerid_value@OData.Community.Display.V1.FormattedValue"],
                        annotationid: ann.annotationid
                    };
                    if (isDownload) {
                        fileObj.documentbody = ann.documentbody;
                        fileObj.documentbody_binary = ann.documentbody_binary;
                    }
                    return fileObj;
                });

                return res.status(200).send({
                    body: {
                        data: encrypt_value(respData),
                        error: null
                    }
                });

            } else {
                // Return only the first file info
                const ann = annotations[0];
                const respData = {
                    filename: ann.filename,
                    filesize: ann.filesize,
                    mimetype: ann.mimetype,
                    ownername: ann["_ownerid_value@OData.Community.Display.V1.FormattedValue"],
                    annotationid: ann.annotationid
                };
                if (isDownload) {
                    respData.documentbody = ann.documentbody;
                    respData.documentbody_binary = ann.documentbody_binary;
                }

                return res.status(200).send({
                    body: {
                        data: encrypt_value(respData),
                        error: null
                    }
                });

            }

            return res.status(200).send({
                body: {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else {
            return res.status(403).send({
                body: {
                    data: null,
                    error: 'Case/Question/Action item not found'
                }
            });
        }
    } catch (err) {
        console.error('Unhandled error in /fetchUploadedFile:', err);
        return res.status(500).send({
            body: {
                data: null,
                error: 'Internal Server Error'
            }
        });
    }
});

// app.post('/fetchUploadedFile', async function (req, res, next) {
//     let decryptedRqst = decrypt_value(req.body.rqstBody);
//     let errorData = {};
//     let responseguid = decryptedRqst.responseguid;
//     let reqType = decryptedRqst.type;
//     let assessmentUnit = req.user?.assessmentUnitValue
//     let incFound = false
//     let quesFound = false
//     let actionItemFound = false
//     let userGuidanceFound = false

//     //validation
//     if (reqType == 'incident') {
//         //check incidentid

//         const filter = `_mde_assessmentunit_value eq '${assessmentUnit}' and incidentid eq '${responseguid}'`;
//         const uri = `${baseUrl}v9.1/incidents?$filter=${encodeURIComponent(filter)}&$orderby=createdon desc`;

//         // let uri = baseUrl + `v9.1/incidents?$filter=_mde_assessmentunit_value eq ${assessmentUnit} and incidentid eq ${responseguid} and $orderby=createdon desc`

//         let cfg = { ...configObj, url: uri, headers: headersOdata };
//         let incRes = await httpntlmGetAsync(cfg);
//         incFound = incRes?.statusCode === 200;
//         console.log(incRes, "incres")
//         console.log(uri)

//     } else if (reqType == 'actionitem') {
//         //check action item
//         let uri = baseUrl + `v9.1/mde_actionitems?$expand=
//     mde_Category($select=mde_name),
//     mde_ActionCategory($select=mde_name),
//     mde_ActionItemName($select=mde_name)
// &$filter=mde_actionitemid eq ${responseguid}  and _mde_assessmententity_value eq ${assessmentUnit}`
//         let cfg = { ...configObj, url: uri, headers: headersOdata };
//         let actionitemResponse = await httpntlmGetAsync(cfg);
//         actionItemFound = actionitemResponse?.statusCode === 200;

//     } else if (reqType == 'question') {
//         //check action item
//         let uri = baseUrl + `v9.1/mde_executorresponses?$filter=_mde_questionaire_value eq ${responseguid} and _mde_assessmentunit_value eq ${assessmentUnit}`;
//         let cfg = { ...configObj, url: uri, headers: headersOdata };
//         let quesRes = await httpntlmGetAsync(cfg);
//         quesFound = quesRes?.statusCode === 200;


//     } else if (reqType == "userguidance") {
//         userGuidanceFound = true
//     }

//     if (incFound || quesFound || actionItemFound || userGuidanceFound) {

//         let url = baseUrl + "v9.1/annotations?$filter=_objectid_value eq " + responseguid;

//         let config = { ...configObj, url: url, headers: headersFileUpload };

//         httpntlm.get(config, function success(error, response) {
//             //console.log('fetchUploadedFile api error: ', error);
//             //console.log('fetchUploadedFile api response: ', response);
//             let resp = (JSON.parse(response?.body))?.value;
//             let respData = {};
//             if (response?.statusCode == 200) {
//                 if (resp?.length > 0) {
//                     if (decryptedRqst.isDownload) {
//                         respData['documentbody'] = resp[0]?.documentbody;
//                         respData['documentbody_binary'] = resp[0]?.documentbody_binary;
//                     }
//                     respData['filename'] = resp[0]?.filename;
//                     respData['filesize'] = resp[0]?.filesize;
//                     respData['mimetype'] = resp[0]?.mimetype;
//                 }

//                 return res.status(200).send({
//                     'body': {
//                         data: encrypt_value(respData),
//                         error: null
//                     }
//                 });
//             } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
//                 return res.status(500).send({
//                     'body': {
//                         data: null,
//                         error: 'Server Error'
//                     }
//                 });
//             } else if (error) {
//                 return error;
//             }
//         });
//     } else {
//         return res.status(403).send({
//             'body': {
//                 data: null,
//                 error: 'Case/Ques/Actionitem not found'
//             }
//         });
//     }
// });
// app.post('/fetchUploadedFiles', async function (req, res, next) {
//     let decryptedRqst = decrypt_value(req.body.rqstBody);
//     let errorData = {};
//     let responseguids = decryptedRqst.responseguids.map(x => `'${x}'`).toString();

//     for (let i = 0; i < responseguids.length; i++) {

//         //action item
//         let assessmentUnit = req.user?.assessmentUnitValue

//         let uri = baseUrl + `v9.1/mde_actionitems?$expand=
//     mde_Category($select=mde_name),
//     mde_ActionCategory($select=mde_name),
//     mde_ActionItemName($select=mde_name)
// &$filter=mde_actionitemid eq ${responseguids[i]}  and _mde_assessmententity_value eq ${assessmentUnit}`
//         let cfg = { ...configObj, url: uri, headers: headersOdata };
//         const actionitemResponse = await httpntlmGetAsync(cfg);
//         let actionItemFound = actionitemResponse?.statusCode === 200;

//         if (!actionitemID || !actionItemFound) {
//             return res.status(403).send({
//                 'body': {
//                     data: null,
//                     error: 'Action Item not found'
//                 }
//             });
//         }
//     }
//     //let url = baseUrl + "v9.1/annotations?$filter=_objectid_value eq " + responseguid;
//     let url = baseUrl + `v9.1/annotations?$select=filename,_objectid_value&$filter=Microsoft.Dynamics.CRM.In(PropertyName=@p1,PropertyValues=@p2)&@p1='objectid'&@p2=[${responseguids}]`;

//     let config = { ...configObj, url: url, headers: headersFileUpload };

//     httpntlm.get(config, function success(error, response) {
//         //console.log('fetchUploadedFile api error: ', error);
//         //console.log('fetchUploadedFile api response: ', response);
//         let resp = (JSON.parse(response?.body))?.value;
//         let respData;
//         if (response?.statusCode == 200) {
//             if (resp?.length > 0) {
//                 respData = resp?.map(item => {
//                     let fileData = {}
//                     fileData['filename'] = resp[0]?.filename;
//                     fileData['responseguid'] = resp[0]?._objectid_value;
//                     // fileData['annotationid'] = resp[0]?.annotationid;
//                     //respData['documentbody'] = resp[0]?.documentbody;
//                     // fileData['filesize'] = resp[0]?.filesize;
//                     // fileData['mimetype'] = resp[0]?.mimetype;

//                     return fileData;
//                 })
//             }

//             return res.status(200).send({
//                 'body': {
//                     data: encrypt_value(respData),
//                     error: null
//                 }
//             });
//         } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
//             return res.status(500).send({
//                 'body': {
//                     data: null,
//                     error: 'Server Error'
//                 }
//             });
//         } else if (error) {
//             return error;
//         }
//     });
// });

// promisify httpntlm.get as httpntlmGetAsync() as you have done before

// app.post('/fetchUploadedFiles', async function (req, res, next) {
//     try {
//         let decryptedRqst = decrypt_value(req.body.rqstBody);
//         let errorData = {};

//         let responseguidsArr = decryptedRqst.responseguids;
//         if (!Array.isArray(responseguidsArr) || responseguidsArr.length === 0) {
//             return res.status(400).send({
//                 body: { data: null, error: 'Invalid or missing responseguids array' }
//             });
//         }

//         const quotedGuidsForFilter = responseguidsArr.map(x => `'${x}'`);

//         const assessmentUnit = req.user?.assessmentUnitValue;
//         for (let i = 0; i < responseguidsArr.length; i++) {
//             const guid = responseguidsArr[i];
//             let uri = baseUrl + `v9.1/mde_actionitems?$expand=mde_Category($select=mde_name),mde_ActionCategory($select=mde_name),mde_ActionItemName($select=mde_name)&$filter=mde_actionitemid eq ${guid} and _mde_assessmententity_value eq ${assessmentUnit}`;
//             let cfg = { ...configObj, url: uri, headers: headersOdata };

//             let actionitemResponse = await httpntlmGetAsync(cfg);
//             if (actionitemResponse?.statusCode !== 200) {
//                 return res.status(403).send({
//                     body: { data: null, error: `Action Item not found for guid: ${guid}` }
//                 });
//             }
//         }

//         let url = baseUrl + `v9.1/annotations?$select=filename,_objectid_value&$filter=Microsoft.Dynamics.CRM.In(PropertyName=@p1,PropertyValues=@p2)&@p1='objectid'&@p2=[${quotedGuidsForFilter.join(',')}]`;

//         let config = { ...configObj, url: url, headers: headersFileUpload };

//         let annotationsResponse = await httpntlmGetAsync(config);

//         if (annotationsResponse?.statusCode === 200) {
//             let resp = JSON.parse(annotationsResponse.body).value;

//             let respData = resp?.map(item => ({
//                 filename: item.filename,
//                 responseguid: item._objectid_value,
//             }));

//             return res.status(200).send({
//                 body: { data: encrypt_value(respData), error: null }
//             });
//         } else {
//             return res.status(500).send({
//                 body: { data: null, error: 'Failed to fetch annotations' }
//             });
//         }
//     } catch (error) {
//         console.error('fetchUploadedFiles exception:', error);
//         return res.status(500).send({
//             body: { data: null, error: 'Unexpected Error' }
//         });
//     }
// });

app.post('/fetchUploadedFiles', async function (req, res, next) {
    try {
        console.log('Received /fetchUploadedFiles request');

        let decryptedRqst = decrypt_value(req.body.rqstBody);
        // console.log('Decrypted request body:', decryptedRqst);

        let responseguidsArr = decryptedRqst.responseguids;
        if (!Array.isArray(responseguidsArr) || responseguidsArr.length === 0) {
            console.warn('Invalid or missing responseguids array:', responseguidsArr);
            return res.status(400).send({
                body: { data: null, error: 'Invalid or missing responseguids array' }
            });
        }
        // console.log('Response GUIDs to process:', responseguidsArr);

        const quotedGuidsForFilter = responseguidsArr.map(x => `'${x}'`);

        const assessmentUnit = req.user?.assessmentUnitValue;
        // console.log('Assessment Unit:', assessmentUnit);

        for (let i = 0; i < responseguidsArr.length; i++) {
            const guid = responseguidsArr[i];
            let uri = baseUrl + `v9.1/mde_actionitems?$expand=mde_Category($select=mde_name),mde_ActionCategory($select=mde_name),mde_ActionItemName($select=mde_name)&$filter=mde_actionitemid eq ${guid} and _mde_assessmententity_value eq ${assessmentUnit}`;
            let cfg = { ...configObj, url: uri, headers: headersOdata };

            // console.log(`Fetching action item for GUID: ${guid} with URI: ${uri}`);
            let actionitemResponse = await httpntlmGetAsync(cfg);

            // console.log(`HTTP Status for GUID ${guid}:`, actionitemResponse?.statusCode);
            if (actionitemResponse?.statusCode !== 200) {
                console.error(`Action Item not found for guid: ${guid}`);
                return res.status(403).send({
                    body: { data: null, error: `Action Item not found for guid: ${guid}` }
                });
            }
        }

        //let url = baseUrl + `v9.1/annotations?$select=filename,_objectid_value&$filter=Microsoft.Dynamics.CRM.In(PropertyName=@p1,PropertyValues=@p2)&@p1='objectid'&@p2=[${quotedGuidsForFilter.join(',')}]`;
        //let url = baseUrl + `v9.1/annotations?$select=filename,annotationid,_objectid_value&$filter=Microsoft.Dynamics.CRM.In(PropertyName=@p1,PropertyValues=@p2)&@p1='objectid'&@p2=[${quotedGuidsForFilter.join(',')}]`;
        // _ownerid_value is selected so CRM returns the owner's name as a formatted value (Prefer header of headersFileUpload), like /fetchUploadedFile does
        let url = baseUrl + `v9.1/annotations?$select=filename,annotationid,_objectid_value,_ownerid_value&$filter=Microsoft.Dynamics.CRM.In(PropertyName=@p1,PropertyValues=@p2)&@p1='objectid'&@p2=[${quotedGuidsForFilter.join(',')}]`;


        let config = { ...configObj, url: url, headers: headersFileUpload };

        // console.log('Fetching annotations with URL:', url);
        let annotationsResponse = await httpntlmGetAsync(config);
        // console.log('Annotations fetch status:', annotationsResponse?.statusCode);

        if (annotationsResponse?.statusCode === 200) {
            let resp = JSON.parse(annotationsResponse.body).value;
            //   console.log(`Annotations received (${resp.length}):`, resp);

            let respData = resp?.map(item => ({
                filename: item.filename,
                annotationid: item.annotationid,
                responseguid: item._objectid_value,
                ownername: item["_ownerid_value@OData.Community.Display.V1.FormattedValue"] || ''
            }));

            // TEMPORARY (remove after checking): which owners CRM returns for the action item files
            console.log('[TEMP fetchUploadedFiles owners]', JSON.stringify(
                (respData || []).reduce((acc, f) => { acc[f.ownername || '(no owner)'] = (acc[f.ownername || '(no owner)'] || 0) + 1; return acc; }, {})));

            return res.status(200).send({
                body: { data: encrypt_value(respData), error: null }
            });
        } else {
            console.error('Failed to fetch annotations:', annotationsResponse);
            return res.status(500).send({
                body: { data: null, error: 'Failed to fetch annotations' }
            });
        }
    } catch (error) {
        console.error('fetchUploadedFiles exception:', error);
        return res.status(500).send({
            body: { data: null, error: 'Unexpected Error' }
        });
    }
});
app.post('/fetchEnforcementList', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let assessmentUnit = decryptedRqst?.assessmentUnitGuid;

        let url = baseUrl + `v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%20distinct=%22true%22%20mapping=%22logical%22%20output-format=%22xml-platform%22%20version=%221.0%22%3E%20%3Centity%20name=%22mde_questionaireaccounts%22%3E%20%3Cattribute%20name=%22mde_name%22/%3E%20%3Cattribute%20name=%22mde_questionaireaccountsid%22/%3E%20%3Corder%20descending=%22false%22%20attribute=%22mde_name%22/%3E%20%3Cfilter%20type=%22and%22%3E%20%3Ccondition%20attribute=%22mde_assessmentunit%22%20value=%22{${assessmentUnit}}%22%20operator=%22eq%22/%3E%20%3C/filter%3E%20%3Clink-entity%20name=%22mde_enforcement%22%20alias=%22ad%22%20link-type=%22inner%22%20to=%22mde_questionaireaccountsid%22%20from=%22mde_assessmentaccount%22/%3E%20%3C/entity%3E%20%3C/fetch%3E`;

        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {

            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchEnforcementList error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

// Enforcement count for the header "Enforcement" tab: Active (755020000) + Draft (755020003) enforcements of the user's company
// Header "Enforcement" tab count = number of enforcements on the Active page, added up over every assessment of the company.
// Same rules as the page: statuses Active / Draft / Partially Paid, action items whose clause matches the violation's clause,
// and Warning 1/2/3 records of the same violation clause count as one enforcement.
app.post('/fetchEnforcementCount', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let assessmentUnitValue = req.user?.assessmentUnitValue || decryptedRqst?.assessmentUnitGuid;

        const fetchXml = `<fetch version="1.0" output-format="xml-platform" mapping="logical" distinct="false">
  <entity name="mde_enforcement">
    <attribute name="mde_enforcementid" />
    <attribute name="mde_assessmentaccount" />
    <filter type="and">
      <condition attribute="mde_assessmententity" operator="eq" value="{${assessmentUnitValue}}" />
      <condition attribute="mde_enforcementstatus" operator="in">
        <value>755020000</value>
        <value>755020003</value>
        <value>755020005</value>
      </condition>
    </filter>
    <link-entity name="mde_actionplan" from="mde_actionplanid" to="mde_inspectionplan" visible="false" link-type="outer" alias="actionplan">
      <attribute name="mde_actionplanid" />
      <link-entity name="mde_actionitem" alias="actionitem" link-type="inner" to="mde_actionplanid" from="mde_actionplan">
        <attribute name="mde_actionitemid" />
        <attribute name="mde_clausenumberonactionitem" />
      </link-entity>
    </link-entity>
    <link-entity name="mde_violations" from="mde_violationsid" to="mde_violation" visible="false" link-type="outer" alias="violation">
      <attribute name="mde_violationsid" />
      <attribute name="mde_clausenumber" />
    </link-entity>
  </entity>
</fetch>`;
        let url = baseUrl + `v9.1/mde_enforcements?fetchXml=${encodeURIComponent(fetchXml)}`;

        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            if (response?.statusCode == 200) {
                let resp = (JSON.parse(response?.body))?.value || [];
                const clean = (v) => (v === null || v === undefined) ? '' : String(v).trim();
                const groups = new Set();
                resp.forEach((rec) => {
                    const enforcementClause = clean(rec?.['violation.mde_clausenumber']);
                    const actionItemClause = clean(rec?.['actionitem.mde_clausenumberonactionitem']);
                    // action item belongs to another clause -> not part of this enforcement
                    if (enforcementClause && actionItemClause && enforcementClause !== actionItemClause) return;
                    const violationId = clean(rec?.['violation.mde_violationsid']);
                    const assessmentAccount = clean(rec?._mde_assessmentaccount_value);
                    groups.add((violationId || enforcementClause)
                        ? `${assessmentAccount}|${violationId}|${enforcementClause}`
                        : `single|${clean(rec?.mde_enforcementid)}`);
                });
                return res.status(200).send({
                    'body': {
                        data: encrypt_value({ count: groups.size }),
                        error: null
                    }
                });
            } else {
                console.error('fetchEnforcementCount error:', error || response?.statusCode);
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchEnforcementCount error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchEnforcementDetail', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let enforcementId = decryptedRqst?.enforcementId;

        //  let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmentaccount_value%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount
        // `;

        let assessmentUnitValue = req.user.assessmentUnitValue;//token


        // let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${assessmentUnitValue}%20and%20_mde_assessmentaccount_value%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;
        //let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${assessmentUnitValue}%20and%20_mde_assessmentaccount_value%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name,mde_actionplannamearabic),mde_Violation($select=mde_name,mde_arabicviolation,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemarabicname,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;
        // console.log(url)

        // let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_totalfineammount,mde_waivedoffamount,mde_enforcementstatus,mde_name,mde_comment
        // `;
        //let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7Bf741ffc2-e396-f111-a134-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7B6b9893af-42cf-f011-a123-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22account%22%0A%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22account%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20%20%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemarabicname%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%09%09%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%09%20%20%3Cattribute%20name%3D%22mde_identificationaspercd132arabic%22%20%2F%3E%0A%09%20%20%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        //let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7Bf741ffc2-e396-f111-a134-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7B6b9893af-42cf-f011-a123-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22account%22%0A%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22account%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20%20%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%09%09%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        //let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%09%0A%09%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7BenforcementId%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7BassessmentUnitValue%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22account%22%0A%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22account%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20%20%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemarabicname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_identificationaspercd132arabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%09%0A%09%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7B${enforcementId}%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7B${assessmentUnitValue}%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22account%22%0A%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22account%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20%20%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescription%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemarabicname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_identificationaspercd132arabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;

        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            console.log(respData);
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });


    } catch (error) {
        console.error('fetchEnforcementDetail error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchEnforcementHistoricalDetail', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);

        let enforcementId = decryptedRqst?.enforcementId;

        let assessmentUnitValue = req.user.assessmentUnitValue;

        //  let url = baseUrl + `v9.1/mde_enforcements?$filter=mde_enforcementid%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount
        // `;
        //let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7Bf741ffc2-e396-f111-a134-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7B6b9893af-42cf-f011-a123-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22account%22%0A%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22account%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20%20%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%09%09%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        //let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7Bf741ffc2-e396-f111-a134-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7B6b9893af-42cf-f011-a123-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22account%22%0A%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22account%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20%20%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemarabicname%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%09%09%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%09%20%20%3Cattribute%20name%3D%22mde_identificationaspercd132arabic%22%20%2F%3E%0A%09%20%20%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;

        //let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${assessmentUnitValue}%20and%20mde_enforcementid%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;
        let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%09%0A%09%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_enforcementid%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7B${enforcementId}%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7B${assessmentUnitValue}%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22account%22%0A%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22account%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20%20%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescription%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemarabicname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_identificationaspercd132arabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;

        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchEnforcementHistoricalDetail error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchEnforcementHistory', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);

        let assessmentUnit = decryptedRqst?.assessmentUnitGuid;

        //let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${assessmentUnit}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus`;
        let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_actioncategory%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_criticality%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmententity%22%20operator%3D%22eq%22%20value%3D%22%7B${assessmentUnit}%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%3Clink-entity%20name%3D%22account%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22account%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%09%0A%09%3Clink-entity%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescription%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%09%09%0A%20%20%20%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            console.log(respData);
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchEnforcementDetail error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchFinesList', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let assessmentUnit = decryptedRqst?.assessmentUnitGuid;

        //  let url = baseUrl + `v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%20distinct=%22true%22%20mapping=%22logical%22%20output-format=%22xml-platform%22%20version=%221.0%22%3E%20%3Centity%20name=%22mde_questionaireaccounts%22%3E%20%3Cattribute%20name=%22mde_name%22/%3E%20%3Cattribute%20name=%22mde_questionaireaccountsid%22/%3E%20%3Corder%20descending=%22false%22%20attribute=%22mde_name%22/%3E%20%3Cfilter%20type=%22and%22%3E%20%3Ccondition%20attribute=%22mde_assessmentunit%22%20value=%22{${assessmentUnit}}%22%20uitype=%22account%22%20uiname=%22ABC%20LLC%20Testing%201%22%20operator=%22eq%22/%3E%20%3C/filter%3E%20%3Clink-entity%20name=%22mde_actionplan%22%20alias=%22aq%22%20link-type=%22inner%22%20to=%22mde_questionaireaccountsid%22%20from=%22mde_assessmentaccount%22%3E%20%3Clink-entity%20name=%22mde_actionitem%22%20alias=%22ar%22%20link-type=%22inner%22%20to=%22mde_actionplanid%22%20from=%22mde_actionplan%22%3E%20%3Cfilter%20type=%22and%22%3E%20%3Ccondition%20attribute=%22mde_finestatus%22%20operator=%22not-null%22/%3E%20%3C/filter%3E%20%3C/link-entity%3E%20%3C/link-entity%3E%20%3C/entity%3E%20%3C/fetch%3E`;

        let url = baseUrl + `v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%20distinct=%22true%22%20mapping=%22logical%22%20output-format=%22xml-platform%22%20version=%221.0%22%3E%20%3Centity%20name=%22mde_questionaireaccounts%22%3E%20%3Cattribute%20name=%22mde_name%22/%3E%20%3Cattribute%20name=%22mde_questionaireaccountsid%22/%3E%20%3Corder%20descending=%22false%22%20attribute=%22mde_name%22/%3E%20%3Cfilter%20type=%22and%22%3E%20%3Ccondition%20attribute=%22mde_assessmentunit%22%20value=%22{${assessmentUnit}}%22%20operator=%22eq%22/%3E%20%3C/filter%3E%20%3Clink-entity%20name=%22mde_enforcement%22%20alias=%22ad%22%20link-type=%22inner%22%20to=%22mde_questionaireaccountsid%22%20from=%22mde_assessmentaccount%22/%3E%20%3C/entity%3E%20%3C/fetch%3E`;

        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchFinesList error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchFinesDetail', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);

        let finesId = decryptedRqst?.finesId;
        let assessmentUnitValue = req.user?.assessmentUnitValue
        let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20value%3D%22%7B${finesId}%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20value%3D%22%7B${assessmentUnitValue}%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22account%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22account%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescription%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        let config = { ...configObj, url: url, headers: headersFileUpload };
        httpntlm.get(config, function success(error, response) {

            let resp = (JSON.parse(response?.body)?.value);
            let respData = resp;
            console.log(respData);
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchFinesDetail error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchFinesHistoricalDetail', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);

        let finesId = decryptedRqst?.finesId;

        let assessmentUnitValue = req.user.assessmentUnitValue;


        //  let url = baseUrl + `v9.1/mde_actionitems?$filter=mde_actionitemid%20eq%20${finesId}&$expand=mde_ActionPlan($select=mde_name;$expand=mde_AssessmentUnit($select=name)),mde_Violations($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines)&$select=mde_finestatus
        // `;

        //  let url = baseUrl + `v9.1/mde_enforcements?$filter=mde_enforcementid%20eq%20${finesId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount
        // `;
        //let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${assessmentUnitValue}%20andmde_enforcementid%20eq%20${finesId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;
        //let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20value%3D%22%7Bf741ffc2-e396-f111-a134-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20value%3D%22%7B6b9893af-42cf-f011-a123-002248d378a8%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22account%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22account%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_waivedoffamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_totalfineammount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%0A%20%20%20%20%3Corder%20attribute%3D%22mde_name%22%20descending%3D%22false%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_enforcementid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20value%3D%22%7B${finesId}%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20value%3D%22%7B${assessmentUnitValue}%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22assessment%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22account%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22account%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescription%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;

        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {

            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchFinesHistoricalDetail error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchFinesHistory', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);

        let assessmentUnit = decryptedRqst?.assessmentUnitGuid;

        //  let url = baseUrl + `v9.1/mde_actionitems?$filter=mde_ActionPlan/_mde_assessmentunit_value%20eq%20${assessmentUnit}&$expand=mde_ActionPlan($select=mde_name;$expand=mde_AssessmentUnit($select=name)),mde_Violations($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines)&$select=mde_finestatus`;

        //let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${assessmentUnit}&$expand=mde_InspectionPlan($select=mde_name;$expand=mde_AssessmentUnit($select=name)),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines)`;
        let url = baseUrl + `v9.1/mde_enforcements?fetchXml=%3Cfetch%3E%0A%20%20%3Centity%20name%3D%22mde_enforcement%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_actioncategory%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_criticality%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22createdon%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_targetdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22statecode%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_comment%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_enforcementstatus%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmententity%22%20operator%3D%22eq%22%20value%3D%22%7B${assessmentUnit}%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%3Clink-entity%20name%3D%22account%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22account%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22accountid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%09%0A%09%3Clink-entity%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_inspectionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionplan%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22inner%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescription%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%09%09%0A%20%20%20%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20visible%3D%22false%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22violation%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violationsid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningandsuspensionperiodfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningremediationtimeframefines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningfines%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;

        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            console.log(respData);
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchFinesHistory error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchAppealList', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let assessmentUnit = decryptedRqst?.assessmentUnitGuid;

        // let url = baseUrl + `v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%20distinct=%22true%22%20mapping=%22logical%22%20output-format=%22xml-platform%22%20version=%221.0%22%3E%20%3Centity%20name=%22mde_questionaireaccounts%22%3E%20%3Cattribute%20name=%22mde_name%22/%3E%20%3Cattribute%20name=%22mde_questionaireaccountsid%22/%3E%20%3Corder%20descending=%22false%22%20attribute=%22mde_name%22/%3E%20%3Cfilter%20type=%22and%22%3E%20%3Ccondition%20attribute=%22mde_assessmentunit%22%20value=%22{${assessmentUnit}}%22%20uitype=%22account%22%20uiname=%22ABC%20LLC%20Testing%201%22%20operator=%22eq%22/%3E%20%3C/filter%3E%20%3Clink-entity%20name=%22mde_actionplan%22%20alias=%22au%22%20link-type=%22inner%22%20to=%22mde_questionaireaccountsid%22%20from=%22mde_assessmentaccount%22%3E%20%3Clink-entity%20name=%22mde_appeal%22%20alias=%22av%22%20link-type=%22inner%22%20to=%22mde_actionplanid%22%20from=%22mde_inspection%22/%3E%20%3C/link-entity%3E%20%3C/entity%3E%20%3C/fetch%3E`;
        let url = baseUrl + `v9.1/mde_questionaireaccountses?fetchXml=%3Cfetch%20distinct%3D%22true%22%20mapping%3D%22logical%22%20output-format%3D%22xml-platform%22%20version%3D%221.0%22%3E%20%3Centity%20name%3D%22mde_questionaireaccounts%22%3E%20%3Cattribute%20name%3D%22mde_name%22/%3E%20%3Cattribute%20name%3D%22mde_questionaireaccountsid%22/%3E%20%3Corder%20descending%3D%22false%22%20attribute%3D%22mde_name%22/%3E%20%3Cfilter%20type%3D%22and%22%3E%20%3Ccondition%20attribute%3D%22mde_assessmentunit%22%20operator%3D%22eq%22%20value%3D%22{${assessmentUnit}}%22%20uitype%3D%22account%22%20uiname%3D%22ABC%20LLC%20Testing%201%22/%3E%20%3C/filter%3E%20%3Clink-entity%20name%3D%22mde_actionplan%22%20alias%3D%22au%22%20link-type%3D%22inner%22%20to%3D%22mde_questionaireaccountsid%22%20from%3D%22mde_assessmentaccount%22%3E%20%3Clink-entity%20name%3D%22mde_appeal%22%20alias%3D%22av%22%20link-type%3D%22inner%22%20to%3D%22mde_actionplanid%22%20from%3D%22mde_inspection%22%3E%20%3Cfilter%20type%3D%22and%22%3E%20%3Ccondition%20attribute%3D%22mde_appealstatus%22%20operator%3D%22in%22%3E%20%3Cvalue%3E755020000%3C/value%3E%20%3Cvalue%3E755020006%3C/value%3E%20%3C/condition%3E%20%3C/filter%3E%20%3C/link-entity%3E%20%3C/link-entity%3E%20%3C/entity%3E%20%3C/fetch%3E`
        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchAppealList error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchAppealDetail', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);

        let appealId = decryptedRqst?.appealId;
        // let assessmentUnitValue = decryptedRqst?.assessmentAccountGuid
        let assessmentUnitValue = req.user?.assessmentUnitValue

        //      //token validation assessmentUnit == req.user.ass..value
        //    if (decryptedRqst?.assessmentUnitGuid != req.user?.assessmentUnitValue){
        //      console.error('assessmentUnitValue not matched:', error);
        //     return res.status(500).send({
        //         'body': {
        //             data: null,
        //             error: 'Account mismatch error'
        //         }
        //     });
        //    }

        // let url = baseUrl + `v9.1/mde_appeals?$filter=mde_inspection/_mde_assessmentaccount_value%20eq%20${appealId}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name)&$select=mde_name,mde_fineamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_authorizedpersonfullname,mde_authorizedpersonidnumber,mde_authorizedpersonsignature,mde_authorizedpersonsignaturedate,mde_evidencesubmittedbyappellant,mde_appealstatus
        // `;

        // let url = baseUrl + `v9.1/mde_appeals?$filter=_mde_assessmentaccount_value%20eq%20${appealId}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name)&$select=mde_name,mde_fineamount,mde_waivedoffamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_authorizedpersonfullname,mde_authorizedpersonidnumber,mde_authorizedpersonsignature,mde_authorizedpersonsignaturedate`;

        //let url = baseUrl + `v9.1/mde_appeals?$filter=_mde_assessmententity_value%20eq%20${assessmentUnitValue}%20and%20mde_inspection/_mde_assessmentaccount_value%20eq%20${appealId}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name,mde_actionitemstatus,mde_clausenumberonactionitem)&$select=mde_name,mde_fineamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_authorizedpersonfullname,mde_authorizedpersonidnumber,mde_authorizedpersonsignature,mde_authorizedpersonsignaturedate,mde_evidencesubmittedbyappellant,mde_appealstatus,mde_appealsubmittedfromretrurn,mde_commenthistory`;
        let url = baseUrl + `v9.1/mde_appeals?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_appeal%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_incorporationdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_licensenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_companyaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_propertyname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantfullname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantdesignation%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_phonenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_mobilenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantemailaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealsubmissiondate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_reasonforappeal%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violationtype%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violationdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appellantstatement%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_authorizedpersonfullname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_authorizedpersonidnumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_authorizedpersonsignature%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_authorizedpersonsignaturedate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_evidencesubmittedbyappellant%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealsubmittedfromretrurn%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_commenthistory%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmententity%22%20operator%3D%22eq%22%20value%3D%22%7B${assessmentUnitValue}%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%3Clink-entity%20name%3D%22mde_actionplan%22%20from%3D%22mde_actionplanid%22%20to%3D%22mde_inspection%22%20alias%3D%22actionplan%22%20link-type%3D%22inner%22%3E%0A%09%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%09%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%09%3Cfilter%20type%3D%22and%22%3E%0A%09%09%3Ccondition%20attribute%3D%22mde_assessmentaccount%22%20operator%3D%22eq%22%20value%3D%22%7B${appealId}%7D%22%20%2F%3E%0A%09%3C%2Ffilter%3E%0A%09%3Clink-entity%20name%3D%22mde_actionitem%22%20from%3D%22mde_actionplan%22%20to%3D%22mde_actionplanid%22%20alias%3D%22actionitem%22%20link-type%3D%22outer%22%3E%0A%09%09%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescription%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%09%3C%2Flink-entity%3E%0A%3C%2Flink-entity%3E%0A%20%3Clink-entity%20name%3D%22account%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%0A%3C%2Flink-entity%3E%0A%0A%20%20%3Clink-entity%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_questionairestatus%22%20%2F%3E%0A%0A%3C%2Flink-entity%3E%0A%0A%20%3Clink-entity%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%0A%3C%2Flink-entity%3E%0A%0A%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
           
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchAppealDetail error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchAppealHistoricalDetail', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);

        let appealId = decryptedRqst?.appealId;

        let assessmentUnitValue = req.user?.assessmentUnitValue;

        //  let url = baseUrl + `v9.1/mde_appeals?$filter=mde_appealid%20eq%20${appealId}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name)&$select=mde_name,mde_fineamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_authorizedpersonfullname,mde_authorizedpersonidnumber,mde_authorizedpersonsignature,mde_authorizedpersonsignaturedate,mde_evidencesubmittedbyappellant,mde_appealstatus
        // `;

        let url = baseUrl + `v9.1/mde_appeals?fetchXml=%3Cfetch%20version%3D%221.0%22%20output-format%3D%22xml-platform%22%20mapping%3D%22logical%22%20distinct%3D%22false%22%3E%0A%20%20%3Centity%20name%3D%22mde_appeal%22%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_incorporationdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_licensenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_companyaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_propertyname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantfullname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantdesignation%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_phonenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_mobilenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantemailaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealsubmissiondate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_reasonforappeal%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violationtype%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violationdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appellantstatement%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_authorizedpersonfullname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_authorizedpersonidnumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_authorizedpersonsignature%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_authorizedpersonsignaturedate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_evidencesubmittedbyappellant%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealstatus%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealsubmittedfromretrurn%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_commenthistory%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%20type%3D%22and%22%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmententity%22%20operator%3D%22eq%22%20value%3D%22%7B${assessmentUnitValue}%7D%22%20%2F%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_appealid%22%20operator%3D%22eq%22%20value%3D%22%7B${appealId}%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%3Clink-entity%20name%3D%22mde_actionplan%22%20from%3D%22mde_actionplanid%22%20to%3D%22mde_inspection%22%20alias%3D%22actionplan%22%20link-type%3D%22inner%22%3E%0A%09%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%09%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%09%3Clink-entity%20name%3D%22mde_actionitem%22%20from%3D%22mde_actionplan%22%20to%3D%22mde_actionplanid%22%20alias%3D%22actionitem%22%20link-type%3D%22outer%22%3E%0A%09%09%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescription%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%09%09%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%09%3C%2Flink-entity%3E%0A%3C%2Flink-entity%3E%0A%20%3Clink-entity%20name%3D%22account%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%0A%3C%2Flink-entity%3E%0A%0A%20%20%3Clink-entity%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_questionairestatus%22%20%2F%3E%0A%0A%3C%2Flink-entity%3E%0A%0A%20%3Clink-entity%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%0A%3C%2Flink-entity%3E%0A%0A%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            // console.error('fetchAppealHistoricalDetail res:', response);
            // console.error('fetchAppealHistoricalDetail error:', error);

            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {

                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchAppealHistoricalDetail error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/fetchAppealHistory', function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);

        let assessmentUnit = decryptedRqst?.assessmentUnitGuid;

        //token validation assessmentUnit == req.user.ass..value
        if (assessmentUnit != req.user?.assessmentUnitValue) {
            console.error('assessmentUnitValue not matched:', error);
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Account mismatch error'
                }
            });
        }
        //let url = baseUrl + `v9.1/mde_appeals?$filter=_mde_assessmententity_value%20eq%20${assessmentUnit}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name)&$select=mde_name,mde_fineamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_evidencesubmittedbyappellant,mde_appealstatus`;
        //let url = baseUrl + `v9.1/mde_appeals?fetchXml=%3Cfetch%3E%0A%20%20%3Centity%20name%3D%22mde_appeal%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_incorporationdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_licensenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_companyaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_propertyname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantfullname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantdesignation%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_phonenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_mobilenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantemailaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealsubmissiondate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_reasonforappeal%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violationtype%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violationdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appellantstatement%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_evidencesubmittedbyappellant%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealstatus%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%3E%0A%20%20%20%20%20%20%3Ccondition%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20value%3D%22%7B%7BassessmentUnit%7D%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22account%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22assessmententity%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_inspection%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22inner%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22assessmentaccount%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionairestatus%22%20%2F%3E%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20alias%3D%22violation%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%09%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;
        let url = baseUrl + `v9.1/mde_appeals?fetchXml=%3Cfetch%3E%0A%20%20%3Centity%20name%3D%22mde_appeal%22%3E%0A%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealid%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_fineamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_incorporationdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_licensenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_companyaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_propertyname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantfullname%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantdesignation%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_phonenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_mobilenumber%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantemailaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealantaddress%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealsubmissiondate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_reasonforappeal%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violationtype%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_violationdate%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealamount%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appellantstatement%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_evidencesubmittedbyappellant%22%20%2F%3E%0A%20%20%20%20%3Cattribute%20name%3D%22mde_appealstatus%22%20%2F%3E%0A%0A%20%20%20%20%3Cfilter%3E%0A%20%20%20%20%20%20%3Ccondition%0A%20%20%20%20%20%20%20%20attribute%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20%20%20operator%3D%22eq%22%0A%20%20%20%20%20%20%20%20value%3D%22%7B${assessmentUnit}%7D%22%20%2F%3E%0A%20%20%20%20%3C%2Ffilter%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22account%22%0A%20%20%20%20%20%20from%3D%22accountid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmententity%22%0A%20%20%20%20%20%20alias%3D%22assessmententity%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22name%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_actionplan%22%0A%20%20%20%20%20%20from%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20to%3D%22mde_inspection%22%0A%20%20%20%20%20%20alias%3D%22actionplan%22%0A%20%20%20%20%20%20link-type%3D%22inner%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionplanid%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20%20%20name%3D%22mde_actionitem%22%0A%20%20%20%20%20%20%20%20from%3D%22mde_actionplan%22%0A%20%20%20%20%20%20%20%20to%3D%22mde_actionplanid%22%0A%20%20%20%20%20%20%20%20alias%3D%22actionitem%22%0A%20%20%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemid%22%20%2F%3E%3Cattribute%20name%3D%22mde_actionitemdescription%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemstatus%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumberonactionitem%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_1stwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_2ndwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_3rdwarningdate%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemarabicname%22%20%2F%3E%0A%20%20%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_actionitemdescriptionarabic%22%20%2F%3E%0A%0A%20%20%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_questionaireaccounts%22%0A%20%20%20%20%20%20from%3D%22mde_questionaireaccountsid%22%0A%20%20%20%20%20%20to%3D%22mde_assessmentaccount%22%0A%20%20%20%20%20%20alias%3D%22assessmentaccount%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_questionairestatus%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%20%20%3Clink-entity%0A%20%20%20%20%20%20name%3D%22mde_violations%22%0A%20%20%20%20%20%20from%3D%22mde_violationsid%22%0A%20%20%20%20%20%20to%3D%22mde_violation%22%0A%20%20%20%20%20%20alias%3D%22violation%22%0A%20%20%20%20%20%20link-type%3D%22outer%22%3E%0A%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_name%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_arabicviolation%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_violations%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauses%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clauseinarabic%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_clausenumber%22%20%2F%3E%0A%20%20%20%20%20%20%3Cattribute%20name%3D%22mde_identificationaspercd132arabic%22%20%2F%3E%0A%0A%20%20%20%20%3C%2Flink-entity%3E%0A%0A%20%20%3C%2Fentity%3E%0A%3C%2Ffetch%3E`;

        let config = { ...configObj, url: url, headers: headersFileUpload };

        httpntlm.get(config, function success(error, response) {
            let resp = (JSON.parse(response?.body))?.value;
            let respData = resp;
            console.log(respData);
            if (response?.statusCode == 200) {

                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            } else if (error) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }
        });

    } catch (error) {
        console.error('fetchAppealDetail error:', error);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

app.post('/submitAppeal', async function (req, res, next) {

    try {
        // Decrypt incoming request (your decrypt_value implementation)
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let assessmentUnit = req.user?.assessmentUnitValue
        // Support multiple shapes: decryptedRqst.payload, decryptedRqst.form, or top-level fields
        const source = decryptedRqst?.payload ?? decryptedRqst?.form ?? decryptedRqst ?? {};

        // Get appeal id from common possible keys
        const appealId = decryptedRqst?.appealId
            || decryptedRqst?.mde_appealid
            || source?.mde_appealid
            || source?.appealId
            || null;

        // Determine assessment status (used for validation)
        const assessmentStatus = decryptedRqst?.statusCode
            || decryptedRqst?.assessmentStatus
            || source?.assessmentStatus
            || source?.statusCode
            || null;
        // // SERVER-SIDE VALIDATION: block if "Assessment Under Review"
        // if (Number(assessmentStatus) === 755020001){
        //     return res.status(400).send({
        //         'body': {
        //             data: null,
        //             error: 'Assessment is Under Review. Appeal cannot be submitted.'
        //         }
        //     });
        // }

        //Please allow the 755,020,011 (Submitted for Internal Review) and 755,020,001 (Assessment Under review)
        if (Number(assessmentStatus) != 755020001 && Number(assessmentStatus) != 755020011) {
            return res.status(200).send({
                'body': {
                    data: null,
                    error: 'Assessment is in progress. Appeal cannot be submitted.'
                }
            });
        }

        // Check appeal
        let appealUri = baseUrl + `v9.1/mde_appeals?$filter=_mde_assessmententity_value eq ${assessmentUnit} and mde_inspection/_mde_assessmentaccount_value eq ${appealId}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name)&$select=mde_name,mde_fineamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_authorizedpersonfullname,mde_authorizedpersonidnumber,mde_authorizedpersonsignature,mde_authorizedpersonsignaturedate,mde_evidencesubmittedbyappellant,mde_appealstatus,mde_appealsubmittedfromretrurn`;
        let appealConfig = { ...configObj, url: appealUri, headers: headersFileUpload };

        let appealResponse = await httpntlmGetAsync(appealConfig);
        let appealFound = appealResponse?.statusCode === 200;

        if (!appealId || !appealFound) {
            return res.status(403).send({
                'body': {
                    data: null,
                    error: 'Appeal not found'
                }
            });
        }
        // Build Dynamics PATCH body from incoming fields (only include keys you want to update)
        // Accept either exact field names or nested payload form names.
        let rqstBody = {
            // monetary / general fields
            ...(source.mde_fineamount !== undefined && { mde_fineamount: source.mde_fineamount }),
            ...(source.mde_waivedoffamount !== undefined && { mde_waivedoffamount: source.mde_waivedoffamount }),
            ...(source.mde_commenthistory !== undefined && { mde_commenthistory: source.mde_commenthistory }),


            // entity details
            ...(source.mde_incorporationdate !== undefined && { mde_incorporationdate: source.mde_incorporationdate }),
            ...(source.mde_licensenumber !== undefined && { mde_licensenumber: source.mde_licensenumber }),
            ...(source.mde_companyaddress !== undefined && { mde_companyaddress: source.mde_companyaddress }),
            ...(source.mde_propertyname !== undefined && { mde_propertyname: source.mde_propertyname }),

            // appellant / contact details
            ...(source.mde_appealantfullname !== undefined && { mde_appealantfullname: source.mde_appealantfullname }),
            ...(source.mde_appealantdesignation !== undefined && { mde_appealantdesignation: source.mde_appealantdesignation }),
            ...(source.mde_phonenumber !== undefined && { mde_phonenumber: source.mde_phonenumber }),
            ...(source.mde_mobilenumber !== undefined && { mde_mobilenumber: source.mde_mobilenumber }),
            ...(source.mde_appealantemailaddress !== undefined && { mde_appealantemailaddress: source.mde_appealantemailaddress }),
            ...(source.mde_appealantaddress !== undefined && { mde_appealantaddress: source.mde_appealantaddress }),

            // appeal details
            ...(source.mde_appealsubmissiondate !== undefined && { mde_appealsubmissiondate: source.mde_appealsubmissiondate }),
            ...(source.mde_reasonforappeal !== undefined && { mde_reasonforappeal: source.mde_reasonforappeal }),
            ...(source.mde_violationtype !== undefined && { mde_violationtype: source.mde_violationtype }),
            ...(source.mde_violationdate !== undefined && { mde_violationdate: source.mde_violationdate }),
            ...(source.mde_appealamount !== undefined && { mde_appealamount: source.mde_appealamount }),
            ...(source.mde_appellantstatement !== undefined && { mde_appellantstatement: source.mde_appellantstatement }),

            // authorized person
            ...(source.mde_authorizedpersonfullname !== undefined && { mde_authorizedpersonfullname: source.mde_authorizedpersonfullname }),
            ...(source.mde_authorizedpersonidnumber !== undefined && { mde_authorizedpersonidnumber: source.mde_authorizedpersonidnumber }),
            ...(source.mde_authorizedpersonsignature !== undefined && { mde_authorizedpersonsignature: source.mde_authorizedpersonsignature }),
            ...(source.mde_authorizedpersonsignaturedate !== undefined && { mde_authorizedpersonsignaturedate: source.mde_authorizedpersonsignaturedate }),
            ...(source.mde_appealsubmittedfromretrurn !== undefined && { mde_appealsubmittedfromretrurn: source.mde_appealsubmittedfromretrurn })

        };
        // console.log(rqstBody)
        // Build the Dynamics URL (v9.1 same pattern as your saveActionItem)
        const url = baseUrl + "v9.1/mde_appeals(" + appealId + ")";

        // Build config just like your saveActionItem
        const config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };

        // Perform PATCH using httpntlm (same library as your example)
        httpntlm.patch(config, function success(error, response) {
            if (response && (response.statusCode === 204 || response.statusCode === 200)) {
                // Build response payload (encrypted)
                let respData = { isUpdated: true };
                return res.status(200).send({
                    'body': {
                        data: encrypt_value(respData),
                        error: null
                    }
                });
            }

            // Known server/client errors -> map to Server Error (same style as your example)
            if (response && (response.statusCode === 400 || response.statusCode === 401 || response.statusCode === 403 || response.statusCode === 500)) {
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }

            // unexpected error from httpntlm
            if (error) {
                console.error('submitAppeal httpntlm error:', error);
                return res.status(500).send({
                    'body': {
                        data: null,
                        error: 'Server Error'
                    }
                });
            }

            // fallback
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Unknown server response'
                }
            });
        });

    } catch (err) {
        console.error('submitAppeal exception:', err);
        return res.status(500).send({
            'body': {
                data: null,
                error: 'Server Error'
            }
        });
    }
});

// app.post('/saveEnforcement', function (req, res, next) {
//     try {
//         // decrypt incoming request (same helper you use elsewhere)
//         let decryptedRqst = decrypt_value(req.body.rqstBody);

//         // support multiple shapes: decrypted.payload, decrypted.form, or top-level
//         const source = decryptedRqst?.payload ?? decryptedRqst?.form ?? decryptedRqst ?? {};

//         // enforcement id from possible keys
//         const enforcementId = decryptedRqst?.enforcementId
//             || decryptedRqst?.mde_enforcementid
//             || source?.mde_enforcementid
//             || source?.enforcementId
//             || null;

//         if (!enforcementId) {
//             return res.status(400).send({
//                 body: {
//                     data: null,
//                     error: 'Missing enforcement id in request.'
//                 }
//             });
//         }

//         //check enforcementid
//         let assessmentUnitValue = req.user.assessmentUnitValue;//token
//         let enforcementFound = false

//         let uri = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${assessmentUnitValue}%20and%20_mde_assessmentaccount_value%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;

//         // let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_totalfineammount,mde_waivedoffamount,mde_enforcementstatus,mde_name,mde_comment
//         // `;

//         let cfg = { ...configObj, url: uri, headers: headersFileUpload };

//         httpntlm.get(cfg, function success(error, response) {
//             if (response?.statusCode == 200) {
//                 enforcementFound = true
//             }
//         });


//         if (!enforcementFound) {
//             console.error('enforcement not found exception:', err);
//             return res.status(500).send({
//                 body: { data: null, error: 'Enforcement not found error' }
//             });
//         }


//         // comment to update (expected key: mde_comment)
//         const comment = decryptedRqst?.commentHistory
//             || source?.commentHistory
//             || null;

//         if (comment === null || comment === undefined) {
//             return res.status(400).send({
//                 body: {
//                     data: null,
//                     error: 'Missing mde_comment in request.'
//                 }
//             });
//         }

//         // Build Dynamics PATCH body (only send fields you want to update)
//         const rqstBody = {
//             mde_comment: comment
//         };


//         const url = baseUrl + "v9.1/mde_enforcements(" + enforcementId + ")";

//         // Build config similar to your other handlers
//         const config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };

//         // Perform PATCH using httpntlm (same library as your example)
//         httpntlm.patch(config, function (error, response) {
//             // success — Dynamics may return 204 (no content) or 200 in some cases
//             if (response && (response.statusCode === 204 || response.statusCode === 200)) {
//                 let respData = { isUpdated: true };
//                 return res.status(200).send({
//                     body: {
//                         data: encrypt_value(respData),
//                         error: null
//                     }
//                 });
//             }

//             // map known server/client errors to Server Error (same style as submitAppeal)
//             if (response && (response.statusCode === 400 || response.statusCode === 401 || response.statusCode === 403 || response.statusCode === 500)) {
//                 return res.status(500).send({
//                     body: {
//                         data: null,
//                         error: 'Server Error' + error
//                     }
//                 });
//             }

//             // unexpected httpntlm error
//             if (error) {
//                 console.error('updateEnforcementComment httpntlm error:', error);
//                 return res.status(500).send({
//                     body: {
//                         data: null,
//                         error: 'error' + error
//                     }
//                 });
//             }

//             // fallback
//             return res.status(500).send({
//                 body: {
//                     data: null,
//                     error: 'Unknown server response'
//                 }
//             });
//         });

//     } catch (err) {
//         console.error('updateEnforcementComment exception:', err);
//         return res.status(500).send({
//             body: {
//                 data: null,
//                 error: 'Server Error'
//             }
//         });
//     }
// });

app.post('/saveEnforcement', async function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);

        const source = decryptedRqst?.payload ?? decryptedRqst?.form ?? decryptedRqst ?? {};

        const enforcementId =
            decryptedRqst?.enforcementId ||
            decryptedRqst?.mde_enforcementid ||
            source?.mde_enforcementid ||
            source?.enforcementId ||
            null;

        if (!enforcementId) {
            return res.status(400).send({
                body: { data: null, error: 'Missing enforcement id in request.' }
            });
        }

        let assessmentUnitValue = req.user.assessmentUnitValue;

        let uri = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value eq ${assessmentUnitValue} and _mde_assessmentaccount_value eq ${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;

        let cfg = { ...configObj, url: uri, headers: headersFileUpload };

        // Await the GET response:
        let enforcementResponse = await httpntlmGetAsync(cfg);

        if (enforcementResponse?.statusCode !== 200) {
            console.error('enforcement not found error');
            return res.status(500).send({
                body: { data: null, error: 'Enforcement not found error' }
            });
        }

        const comment = decryptedRqst?.commentHistory || source?.commentHistory || null;

        if (comment === null || comment === undefined) {
            return res.status(400).send({
                body: { data: null, error: 'Missing mde_comment in request.' }
            });
        }

        const rqstBody = { mde_comment: comment };
        const url = baseUrl + "v9.1/mde_enforcements(" + enforcementId + ")";
        const config = { ...configObj, url: url, body: JSON.stringify(rqstBody), headers: headers };

        httpntlm.patch(config, function (error, response) {
            if (response && (response.statusCode === 204 || response.statusCode === 200)) {
                let respData = { isUpdated: true };
                return res.status(200).send({
                    body: { data: encrypt_value(respData), error: null }
                });
            }

            if (response && [400, 401, 403, 500].includes(response.statusCode)) {
                return res.status(500).send({
                    body: { data: null, error: 'Server Error' + error }
                });
            }

            if (error) {
                console.error('updateEnforcementComment httpntlm error:', error);
                return res.status(500).send({
                    body: { data: null, error: 'error' + error }
                });
            }

            return res.status(500).send({
                body: { data: null, error: 'Unknown server response' }
            });
        });

    } catch (err) {
        console.error('updateEnforcementComment exception:', err);
        return res.status(500).send({
            body: { data: null, error: 'Server Error' }
        });
    }
});

// app.post('/uploadEnforcementDocuments', function (req, res, next) {
//     try {
//         let decryptedRqst = decrypt_value(req.body.rqstBody);
//         let errorData = {};
//         // Extract parameters from decrypted request
//         let enforcementId = decryptedRqst.appealId; // GUID of appeal record
//         let fileName = decryptedRqst?.documents[0]?.fileName;
//         let base64Data = decryptedRqst?.documents[0]?.base64; // base64 file content
//         let mimeType = decryptedRqst.mimeType || getMimeType(fileName); // auto-detect if not sent

//         // Safety checks
//         if (!enforcementId || !fileName || !base64Data) {
//             return res.status(400).send({
//                 body: { data: null, error: 'Missing required fields (appealId, fileName, base64Data)' }
//             });
//         }

//         //check enforcementid
//         let assessmentUnitValue = req.user.assessmentUnitValue;//token
//         let enforcementFound = false

//         let uri = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${assessmentUnitValue}%20and%20_mde_assessmentaccount_value%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;

//         // let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_totalfineammount,mde_waivedoffamount,mde_enforcementstatus,mde_name,mde_comment
//         // `;

//         let cfg = { ...configObj, url: uri, headers: headersFileUpload };

//         httpntlm.get(cfg, function success(error, response) {
//             if (response?.statusCode == 200) {
//                 enforcementFound = true
//             }
//         });


//         if (!enforcementFound) {
//             console.error('enforcement not found exception:', err);
//             return res.status(500).send({
//                 body: { data: null, error: 'Enforcement not found error' }
//             });
//         }

//         // Build Dynamics request payload
//         let rqstBody = {
//             subject: "Enforcement Document Upload",
//             notetext: "Document submitted via portal",
//             filename: fileName,
//             mimetype: mimeType,
//             documentbody: base64Data,
//             "objectid_mde_enforcement@odata.bind": "/mde_enforcements(" + enforcementId + ")"
//         };

//         url = baseUrl + "v9.1/annotations";
//         config = {
//             ...configObj,
//             url: url,
//             body: JSON.stringify(rqstBody),
//             headers: headersFileUpload
//         };

//         httpntlm.post(config, function (error, response) {
//             let respData = {};

//             if (response?.statusCode === 201) {
//                 respData['isUploaded'] = true;
//                 return res.status(200).send({
//                     body: {
//                         data: encrypt_value(respData),
//                         error: null
//                     }
//                 });
//             } else if (
//                 response?.statusCode === 400 ||
//                 response?.statusCode === 401 ||
//                 response?.statusCode === 403 ||
//                 response?.statusCode === 413 ||
//                 response?.statusCode === 500
//             ) {
//                 return res.status(500).send({
//                     body: {
//                         data: null,
//                         error: 'Dynamics API Error: ' + (response?.statusCode || 'Unknown')
//                     }
//                 });
//             } else if (error) {
//                 console.error('uploadAppealDocument error:', error);
//                 return res.status(500).send({
//                     body: { data: null, error: 'Internal Server Error' }
//                 });
//             } else {
//                 console.warn('Unexpected response:', response?.statusCode);
//                 return res.status(500).send({
//                     body: { data: null, error: 'Unexpected Dynamics response' }
//                 });
//             }
//         });

//     } catch (err) {
//         console.error('uploadAppealDocument exception:', err);
//         return res.status(500).send({
//             body: { data: null, error: 'Unexpected Error' }
//         });
//     }
// });

app.post('/uploadEnforcementDocuments', async function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let enforcementId = decryptedRqst.appealId; // Note: is this correct? You named it enforcementId but reading appealId here
        let fileName = decryptedRqst?.documents[0]?.fileName;
        let base64Data = decryptedRqst?.documents[0]?.base64;
        let mimeType = decryptedRqst.mimeType || getMimeType(fileName);

        // Safety checks
        if (!enforcementId || !fileName || !base64Data) {
            return res.status(400).send({
                body: { data: null, error: 'Missing required fields (appealId, fileName, base64Data)' }
            });
        }

        let assessmentUnitValue = req.user.assessmentUnitValue;

        let uri = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value eq ${assessmentUnitValue} and _mde_assessmentaccount_value eq ${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;

        let cfg = { ...configObj, url: uri, headers: headersFileUpload };

        let enforcementResponse;
        try {
            enforcementResponse = await httpntlmGetAsync(cfg);
        } catch (err) {
            console.error('NTLM GET error checking enforcement:', err);
            return res.status(500).send({ body: { data: null, error: 'Server Error' } });
        }

        if (enforcementResponse?.statusCode !== 200) {
            return res.status(500).send({
                body: { data: null, error: 'Enforcement not found error' }
            });
        }

        // Build Dynamics request payload
        let rqstBody = {
            subject: "Enforcement Document Upload",
            notetext: "Document submitted via portal",
            filename: fileName,
            mimetype: mimeType,
            documentbody: base64Data,
            "objectid_mde_enforcement@odata.bind": "/mde_enforcements(" + enforcementId + ")"
        };

        let postUrl = baseUrl + "v9.1/annotations";
        let postConfig = {
            ...configObj,
            url: postUrl,
            body: JSON.stringify(rqstBody),
            headers: headersFileUpload
        };

        httpntlm.post(postConfig, function (error, response) {
            if (response?.statusCode === 201) {
                let respData = { isUploaded: true };
                return res.status(200).send({
                    body: { data: encrypt_value(respData), error: null }
                });
            } else if (
                [400, 401, 403, 413, 500].includes(response?.statusCode)
            ) {
                return res.status(500).send({
                    body: { data: null, error: 'Dynamics API Error: ' + (response?.statusCode || 'Unknown') }
                });
            } else if (error) {
                console.error('uploadAppealDocument error:', error);
                return res.status(500).send({
                    body: { data: null, error: 'Internal Server Error' }
                });
            } else {
                console.warn('Unexpected response:', response?.statusCode);
                return res.status(500).send({
                    body: { data: null, error: 'Unexpected Dynamics response' }
                });
            }
        });

    } catch (err) {
        console.error('uploadAppealDocument exception:', err);
        return res.status(500).send({
            body: { data: null, error: 'Unexpected Error' }
        });
    }
});

// app.post('/uploadDocuments', async function (req, res, next) {
//     try {
//         let decryptedRqst = decrypt_value(req.body.rqstBody);
//         let appealId = decryptedRqst.appealId;
//         let fileName = decryptedRqst?.documents[0]?.fileName;
//         let base64Data = decryptedRqst?.documents[0]?.base64;
//         let mimeType = decryptedRqst.mimeType || getMimeType(fileName);

//         // Safety checks
//         if (!appealId || !fileName || !base64Data) {
//             return res.status(400).send({
//                 body: { data: null, error: 'Missing required fields (appealId, fileName, base64Data)' }
//             });
//         }

//         let assessmentUnitValue = req.user?.assessmentUnitValue;

//         let url = baseUrl + `v9.1/mde_appeals?$filter=_mde_assessmententity_value eq ${assessmentUnitValue} and mde_inspection/_mde_assessmentaccount_value eq ${appealId}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name)&$select=mde_name,mde_fineamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_authorizedpersonfullname,mde_authorizedpersonidnumber,mde_authorizedpersonsignature,mde_authorizedpersonsignaturedate,mde_evidencesubmittedbyappellant,mde_appealstatus`;

//         let config = { ...configObj, url: url, headers: headersFileUpload };

//         let appealResponse = await httpntlmGetAsync(config);

//         if (appealResponse?.statusCode !== 200) {
//             return res.status(403).send({
//                 body: { data: null, error: 'Appeal not found' }
//             });
//         }

//         // Build payload
//         let rqstBody = {
//             subject: "Appeal Document Upload",
//             notetext: "Document submitted via portal",
//             filename: fileName,
//             mimetype: mimeType,
//             documentbody: base64Data,
//             "objectid_mde_appeal@odata.bind": "/mde_appeals(" + appealId + ")"
//         };

//         const postUrl = baseUrl + "v9.1/annotations";
//         const postConfig = {
//             ...configObj,
//             url: postUrl,
//             body: JSON.stringify(rqstBody),
//             headers: headersFileUpload
//         };

//         httpntlm.post(postConfig, function (error, response) {
//             if (response?.statusCode === 201) {
//                 let respData = { isUploaded: true };
//                 return res.status(200).send({
//                     body: { data: encrypt_value(respData), error: null }
//                 });
//             } else if ([400, 401, 403, 413, 500].includes(response?.statusCode)) {
//                 return res.status(500).send({
//                     body: { data: null, error: 'Dynamics API Error: ' + (response?.statusCode || 'Unknown') }
//                 });
//             } else if (error) {
//                 console.error('uploadAppealDocument error:', error);
//                 return res.status(500).send({
//                     body: { data: null, error: 'Internal Server Error' }
//                 });
//             } else {
//                 console.warn('Unexpected response:', response?.statusCode);
//                 return res.status(500).send({
//                     body: { data: null, error: 'Unexpected Dynamics response' }
//                 });
//             }
//         });

//     } catch (err) {
//         console.error('uploadAppealDocument exception:', err);
//         return res.status(500).send({
//             body: { data: null, error: 'Unexpected Error' }
//         });
//     }
// });

app.post('/uploadDocuments', async function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let appealId = decryptedRqst.appealId;
        let documents = decryptedRqst.documents;

        if (!appealId || !Array.isArray(documents) || documents.length === 0) {
            return res.status(400).send({
                body: { data: null, error: 'Missing required fields (appealId or documents)' }
            });
        }

        let assessmentUnitValue = req.user?.assessmentUnitValue;

        let url = baseUrl + `v9.1/mde_appeals?$filter=_mde_assessmententity_value eq ${assessmentUnitValue} and mde_inspection/_mde_assessmentaccount_value eq ${appealId}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name)&$select=mde_name,mde_fineamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_authorizedpersonfullname,mde_authorizedpersonidnumber,mde_authorizedpersonsignature,mde_authorizedpersonsignaturedate,mde_evidencesubmittedbyappellant,mde_appealstatus`;

        const config = { ...configObj, url: url, headers: headersFileUpload };
        const appealResponse = await httpntlmGetAsync(config);
        if (appealResponse?.statusCode !== 200) {
            return res.status(403).send({
                body: { data: null, error: 'Appeal not found' }
            });
        }

        const results = [];

        // Helper function to get MIME type if not provided
        function getMimeTypeOrDefault(fileName, mimeType) {
            return mimeType || getMimeType(fileName);
        }

        // Upload files sequentially
        for (const doc of documents) {
            const fileName = doc.fileName;
            const base64Data = doc.base64;
            const mimeType = getMimeTypeOrDefault(fileName, doc.mimeType);

            if (!fileName || !base64Data) {
                results.push({
                    fileName,
                    success: false,
                    error: 'Missing fileName or base64 data'
                });
                continue;
            }

            const rqstBody = {
                subject: 'Appeal Document Upload',
                notetext: 'Document submitted via portal',
                filename: fileName,
                mimetype: mimeType,
                documentbody: base64Data,
                'objectid_mde_appeal@odata.bind': `/mde_appeals(${appealId})`
            };

            const postUrl = baseUrl + 'v9.1/annotations';
            const postConfig = {
                ...configObj,
                url: postUrl,
                body: JSON.stringify(rqstBody),
                headers: headersFileUpload
            };

            try {
                const response = await new Promise((resolve, reject) => {
                    httpntlm.post(postConfig, (error, res) => {
                        if (error) {
                            reject(error);
                        } else {
                            resolve(res);
                        }
                    });
                });

                if (response?.statusCode === 201) {
                    results.push({ fileName, success: true });
                } else {
                    results.push({
                        fileName,
                        success: false,
                        httpStatus: response?.statusCode
                    });
                }
            } catch (err) {
                results.push({ fileName, success: false, error: err.message || 'Upload failed' });
            }
        }

        // Decide overall success status
        const isAllSuccess = results.every(r => r.success);

        return res.status(isAllSuccess ? 200 : 500).send({
            body: {
                data: encrypt_value(results),
                error: isAllSuccess ? null : 'One or more files failed to upload'
            }
        });

    } catch (err) {
        console.error('uploadDocuments exception:', err);
        return res.status(500).send({
            body: { data: null, error: 'Unexpected Error' }
        });
    }
});

function getMimeType(fileName) {
    if (!fileName || typeof fileName !== 'string') return 'application/octet-stream';
    const ext = fileName.split('.').pop().toLowerCase();
    const mimeTypes = {
        pdf: 'application/pdf',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        gif: 'image/gif',
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        txt: 'text/plain',
        csv: 'text/csv',
        json: 'application/json'
    };
    return mimeTypes[ext] || 'application/octet-stream';
}

// app.post('/fetchDocumentList', function (req, res, next) {
//     let decryptedRqst = decrypt_value(req.body.rqstBody);
//     let errorData = {};
//     let responseguid = decryptedRqst.responseguid;

//     //validation appeal/enforcement
//     let appealFound = false
//     let assessmentUnitValue = req.user?.assessmentUnitValue

//     let uri = baseUrl + `v9.1/mde_appeals?$filter=_mde_assessmententity_value%20eq%20${assessmentUnitValue}%20and%20mde_inspection/_mde_assessmentaccount_value%20eq%20${responseguid}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name)&$select=mde_name,mde_fineamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_authorizedpersonfullname,mde_authorizedpersonidnumber,mde_authorizedpersonsignature,mde_authorizedpersonsignaturedate,mde_evidencesubmittedbyappellant,mde_appealstatus`;
//     console.log(uri, "appeal")

//     let cfg = { ...configObj, url: uri, headers: headersFileUpload };

//     httpntlm.get(cfg, function success(error, response) {
//         if (response?.statusCode == 200) {
//             appealFound = true
//             console.log('appealFound fould')
//         }
//     });
//     let enforcementFound = false

//     if (!appealFound) {
//         //check enforcementid

//         let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${assessmentUnitValue}%20and%20_mde_assessmentaccount_value%20eq%20${responseguid}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;
//         console.log(uri, "enf")
//         // let url = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value%20eq%20${enforcementId}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_totalfineammount,mde_waivedoffamount,mde_enforcementstatus,mde_name,mde_comment
//         // `;

//         cfg = { ...configObj, url: uri, headers: headersFileUpload };

//         httpntlm.get(cfg, function success(error, response) {
//             if (response?.statusCode == 200) {
//                 enforcementFound = true
//             }
//         });
//     }
//     console.log("before passed ", enforcementFound, appealFound)

//     if (enforcementFound || appealFound) {


//         console.log("passed ", enforcementFound, appealFound)

//         let url = baseUrl + "v9.1/annotations?$filter=_objectid_value eq " + responseguid;

//         let config = { ...configObj, url: url, headers: headersFileUpload };

//         httpntlm.get(config, function success(error, response) {
//             //console.log('fetchUploadedFile api error: ', error);
//             //console.log('fetchUploadedFile api response: ', response);
//             let resp = (JSON.parse(response?.body))?.value;
//             let respData = {};
//             if (response?.statusCode == 200) {
//                 if (resp?.length > 0) {
//                     return res.status(200).send({
//                         'body': {
//                             data: encrypt_value(resp),
//                             error: null
//                         }
//                     });
//                 } else {
//                     return res.status(200).send({
//                         'body': {
//                             data: '',
//                             error: null
//                         }
//                     });
//                 }
//             } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 500 || response?.statusCode == 413 || response?.statusCode == 403) {
//                 return res.status(500).send({
//                     'body': {
//                         data: null,
//                         error: 'Server Error'
//                     }
//                 });
//             } else if (error) {
//                 return error;
//             }
//         });
//     } else {
//         return res.status(500).send({
//             'body': {
//                 data: null,
//                 error: 'Server Error'
//             }
//         });
//     }
// });

// Helper function to promisify httpntlm.get
function httpntlmGetAsync(config) {
    return new Promise((resolve, reject) => {
        httpntlm.get(config, (error, response) => {
            if (error) {
                reject(error);
            } else {
                resolve(response);
            }
        });
    });
}

app.post('/fetchDocumentList', async function (req, res, next) {
    try {
        let decryptedRqst = decrypt_value(req.body.rqstBody);
        let responseguid = decryptedRqst.responseguid;
        let assessmentUnitValue = req.user?.assessmentUnitValue;

        // Check appeal
        let appealUri = baseUrl + `v9.1/mde_appeals?$filter=_mde_assessmententity_value eq ${assessmentUnitValue} and mde_inspection/_mde_assessmentaccount_value eq ${responseguid}&$expand=mde_assessmententity($select=name),mde_assessmentaccount($select=mde_questionairestatus),mde_inspection($select=mde_name),mde_violation($select=mde_name),mde_actionitem($select=mde_name)&$select=mde_name,mde_fineamount,mde_incorporationdate,mde_licensenumber,mde_companyaddress,mde_propertyname,mde_appealantfullname,mde_appealantdesignation,mde_phonenumber,mde_mobilenumber,mde_appealantemailaddress,mde_appealantaddress,mde_appealsubmissiondate,mde_reasonforappeal,mde_violationtype,mde_violationdate,mde_appealamount,mde_appellantstatement,mde_authorizedpersonfullname,mde_authorizedpersonidnumber,mde_authorizedpersonsignature,mde_authorizedpersonsignaturedate,mde_evidencesubmittedbyappellant,mde_appealstatus`;
        let appealConfig = { ...configObj, url: appealUri, headers: headersFileUpload };

        let appealResponse = await httpntlmGetAsync(appealConfig);
        let appealFound = appealResponse?.statusCode === 200;

        let enforcementFound = false;
        // Only check enforcement if appeal not found
        if (!appealFound) {
            let enforcementUri = baseUrl + `v9.1/mde_enforcements?$filter=_mde_assessmententity_value eq ${assessmentUnitValue} and _mde_assessmentaccount_value eq ${responseguid}&$expand=mde_AssessmentEntity($select=name),mde_InspectionPlan($select=mde_name),mde_Violation($select=mde_name,mde_1stwarningfines,mde_2ndwarningremediationtimeframefines,mde_3rdwarningandsuspensionperiodfines),mde_actionitem($select=mde_name,mde_actionitemcommenthistory)&$select=mde_actioncategory,mde_criticality,createdon,mde_targetdate,mde_fineamount,statecode,mde_name,mde_comment,mde_enforcementstatus,mde_totalfineammount,mde_waivedoffamount`;
            let enforcementConfig = { ...configObj, url: enforcementUri, headers: headersFileUpload };

            let enforcementResponse = await httpntlmGetAsync(enforcementConfig);
            enforcementFound = enforcementResponse?.statusCode === 200;
        }

        if (appealFound || enforcementFound) {
            // annotationId given = download that one file (same appeal / enforcement ownership checks as above)
            const annotationId = decryptedRqst.annotationId;
            const guidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            if (annotationId && !guidRegex.test(String(annotationId))) {
                return res.status(400).send({ body: { data: null, error: 'Invalid file id' } });
            }
            let annotationUrl = baseUrl + "v9.1/annotations?$filter=_objectid_value eq " + responseguid +
                (annotationId ? " and annotationid eq " + annotationId : "");
            let annotationConfig = { ...configObj, url: annotationUrl, headers: headersFileUpload };

            let annotationRes = await httpntlmGetAsync(annotationConfig);
            let annotations;
            try {
                annotations = JSON.parse(annotationRes.body)?.value;
            } catch (e) {
                console.error('Error parsing annotation response:', e);
                return res.status(500).send({
                    body: {
                        data: null,
                        error: 'Failed to parse server response'
                    }
                });
            }

            // Return all files as array
            const respData = annotations.map(ann => {
                // console.log(ann)
                const fileObj = {
                    filename: ann.filename,
                    filesize: ann.filesize,
                    mimetype: ann.mimetype,
                    ownername: ann["_ownerid_value@OData.Community.Display.V1.FormattedValue"],
                    annotationid: ann.annotationid
                };
                // the file content is only sent when one specific file is requested
                if (annotationId) {
                    fileObj.documentbody = ann.documentbody;
                }
                return fileObj;
            });

            return res.status(200).send({
                body: {
                    data: encrypt_value(respData),
                    error: null
                }
            });


        } else {
            return res.status(403).send({
                body: { data: null, error: 'Appeal/Enforcement not found' }
            });
        }
    } catch (error) {
        console.error(error);
        return res.status(500).send({
            body: { data: null, error: 'Server Error' }
        });
    }
});

app.post('/deleteEnforcement', function (req, res, next) { });

app.use((err, req, res, next) => {
    console.error('Server error:', {
        message: err.message,
        url: req.originalUrl,
        method: req.method,
        timestamp: new Date().toISOString()
    });

    if (err.status === 400 || err.type === 'entity.parse.failed') {
        return res.status(400).send({
            body: {
                data: null,
                error: 'Invalid request. Please check your input and try again.'
            }
        });
    }

    return res.status(err.status || 500).send({
        body: {
            data: null,
            error: 'An unexpected error occurred. Please try again.'
        }
    });
});

app.post('/fetchUserAssessmentEntities', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);
    let email = decryptedRqst.email;
    console.log("email", email)
    let errorData = {};
    let url = baseUrl + `v9.1/contacts?$select=contactid,mde_contactid,mde_password,fullname,mobilephone,mde_isthecontactregistered,mde_role,firstname,lastname,statecode,_mde_assessmentunit_value&$expand=mde_AssessmentUnit($select=name,statecode,mde_customergroup)&$filter=emailaddress1%20eq%20%27${email}%27%20and%20((mde_contactrecordtype1%20eq%20%27First%20Manager%27%20and%20mde_AssessmentUnit/mde_customergroup%20eq%20%27IFZA%27))`;
    let config = { ...configObj, url: url, headers: headersOdata };

    httpntlm.get(config, function success(error, response) {
        console.log('fetchUserAssessmentEntities api error: ', error);
        console.log('fetchUserAssessmentEntities api response: ', response);
        if (response?.statusCode == 200 || response?.statusCode == 204 || response?.statusCode == 201) {
            let resp = (JSON.parse(response?.body))?.value;
            let assmtAccounts = [];
            if (resp?.length > 0) {
                resp.forEach(contact => {
                    let assmtUnit = contact.mde_AssessmentUnit;
                    if (assmtUnit && assmtUnit.statecode === 0) { // active only
                        const id = contact._mde_assessmentunit_value;

                        // Check if already exists in the array to avoid duplicates
                        const exists = assmtAccounts.some(acc => acc.assessmentUnitId === id);
                        if (!exists) {
                            assmtAccounts.push({
                                assessmentUnitId: id,
                                name: assmtUnit.name,
                                customerGroup: assmtUnit.mde_customergroup,
                                accountId: assmtUnit.accountid
                            });
                        }
                    }
                });

            }
            let respData = {
                assessmentAccounts: assmtAccounts
            };
            return res.status(200).send({
                'body': {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else if (response?.statusCode == 400 || response?.statusCode == 401 || response?.statusCode == 403 || response?.statusCode == 500) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        } else if (error) {
            return res.status(500).send({
                'body': {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});

app.post('/ValidateAssessment', function (req, res, next) {
    let decryptedRqst = decrypt_value(req.body.rqstBody);

    if (!decryptedRqst?.AssessmentAccountId) {
        return res.status(400).send({ body: { data: null, error: 'Missing AssessmentAccountId in request' } });
    }
    let rqstBody = JSON.stringify({
        "AssessmentAccountId": decryptedRqst?.AssessmentAccountId,
    });

    let url = baseUrl + "v9.1/mde_ValidateAssessmentResponsesGlobal";
    let config = { ...configObj, url: url, body: rqstBody, headers: headers };
    httpntlm.post(config, function success(error, response) {
        if (error) {
            console.error('NTLM Error:', error);
            return res.status(500).send({
                body: { data: null, error: 'Connection Error' }
            });
        }

        if ([200, 201, 204].includes(response?.statusCode)) {
            let responseData = null;
            try {
                responseData = JSON.parse(response?.body);
            } catch (err) {
                responseData = response?.body || null;
            }
            return res.status(200).send({
                body: {
                    data: encrypt_value(responseData),
                    error: null
                }
            });
        } else {
            let responseData = null;
            try {
                responseData = JSON.parse(response.body);
                console.log(responseData)
            } catch (err) {
                responseData = response.body || null;
            }
            return res.status(500).send({
                body: {
                    data: responseData,
                    error: 'Server Error'
                }
            });
        }
    });
});
app.post('/StartAssessment', function (req, res, next) {
    console.log('StartAssessment called :');

    let decryptedRqst;
    try {
        decryptedRqst = decrypt_value(req.body.rqstBody);
        // console.log('[DEBUG] Decrypted request body:', decryptedRqst);
    } catch (err) {
        console.error('[ERROR] Failed to decrypt request body:', err);
        return res.status(400).send({
            body: { data: null, error: 'Invalid encrypted request body' }
        });
    }

    let questionnaire = decryptedRqst.questionnaire;
    // console.log('[DEBUG] Questionnaire:', questionnaire);

    if (!questionnaire) {
        console.warn('[WARN] Missing questionnaire in request');
        return res.status(400).send({ body: { data: null, error: 'Missing questionnaire in request' } });
    }

    let rqstBody = JSON.stringify({
        mde_assessmentaccessedinportal: true
    });
    // console.log('[DEBUG] Request body to PATCH:', rqstBody);

    let url = baseUrl + "v9.1/mde_questionaireaccountses(" + questionnaire + ")";
    // console.log('[DEBUG] PATCH URL:', url);

    let config = { ...configObj, url: url, body: rqstBody, headers: headers };
    // console.log('[DEBUG] NTLM patch config:', { url: config.url, headers: config.headers, body: config.body });

    httpntlm.patch(config, function success(error, response) {
        if (error) {
            console.error('[ERROR] NTLM PATCH error:', error);
            return res.status(500).send({
                body: { data: null, error: 'Connection Error' }
            });
        }

        // console.log('[DEBUG] NTLM PATCH response statusCode:', response?.statusCode);
        // console.log('[DEBUG] NTLM PATCH response body:', response?.body);

        if ([200, 201, 204].includes(response?.statusCode)) {
            let respData = {}; // Presumably empty response data for success case
            // console.log('[DEBUG] PATCH successful, sending encrypted empty response');
            return res.status(200).send({
                body: {
                    data: encrypt_value(respData),
                    error: null
                }
            });
        } else {
            console.warn('[WARN] PATCH returned error statusCode:', response?.statusCode);
            return res.status(500).send({
                body: {
                    data: null,
                    error: 'Server Error'
                }
            });
        }
    });
});
//changes for angular
const path = require('path');
const { buffer } = require('stream/consumers');
const publicPaths = [
    "/login",
    "/#/login",
    "/loginlogs",
    "/logindate",
    "/checkIfContactExists",
    "/checkIfUserRequestExists",
    "/registration",
    "/checkServerStatus",
    "/uaepass",
    "/saml/acs",
    "/saml/acs/dafz",
    "/sso/result",
    "/config",
    "/sendEmailWithOtp",
    


    // "/public/(.*)"  // wildcard pattern
];
function isPublicRoute(path) {
    return publicPaths.some(publicPath => path.startsWith(publicPath));
}


mainApp.use('/api', authenticateToken, app);

mainApp.use((err, req, res, next) => {
    console.log("checkkkk")
    if (err instanceof Error && err.message === 'Not allowed by CORS') {
        console.log("err cors ", err)
        return res.status(403).json({ message: 'CORS Error: Origin not allowed' });
    }
    console.log("cors success")
    next(err);
});

mainApp.use(express.static(path.join(__dirname, '../Risk-Assessment-Angular/dist/risk-assessment')));



mainApp.get('*', (req, res) => {

    res.sendFile(path.join(__dirname, '../Risk-Assessment-Angular/dist/risk-assessment/index.html'));

});

mainApp.listen(Port, function () {
    console.log(`Server running at http://localhost:${Port}/`);
});
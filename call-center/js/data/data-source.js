/* =====================================================================
 *  DATA SOURCE — the only door between the UI and the data.
 *
 *  The UI calls only the functions exported here. They forward to:
 *    mock-source.js      demo data in browser memory (DATA_MODE = 'mock')
 *    supabase-source.js  the cc_* tables and functions (DATA_MODE = 'supabase')
 *  Both return the same shapes, so no screen needs to know which one is used.
 * ===================================================================== */
import { DATA_MODE } from '../config.js';

export const IS_MOCK = DATA_MODE !== 'supabase';

const impl = IS_MOCK ? await import('./mock-source.js') : await import('./supabase-source.js');

/* Account: null when nobody is signed in (Supabase only; the demo is always signed in). */
export const getAccount = () => impl.getAccount();
export const signIn     = (email, password) => impl.signIn(email, password);
export const signOut    = () => impl.signOut();
export const changePassword = (p) => impl.changePassword(p);
export const signUp     = (email, password) => impl.signUp(email, password);
/* Registration code: a new account types it once to become the call-center account. */
export const joinWithCode        = (code, name) => impl.joinWithCode(code, name);
export const setMyName           = (name) => impl.setMyName(name);
export const setSignupCode       = (code) => impl.setSignupCode(code);
export const getSignupCodeStatus = () => impl.getSignupCodeStatus();

/* Catalog */
// Refresh "by weight / by unit" from the products sheet (Supabase only; at most every 10 min).
export const syncSaleUnits    = () => impl.syncSaleUnits();
export const getProducts      = () => impl.getProducts();
// Data center sync (same as the other tools): last run times, pull from Drive, publish to the product list.
export const lastDataCenterSync = () => impl.lastDataCenterSync();
export const pullDataCenter     = () => impl.pullDataCenter();
export const publishDataCenter  = () => impl.publishDataCenter();
export const getCategories    = () => impl.getCategories();
export const getModifiers     = () => impl.getModifiers();       // add-ons: { groups, links }
export const saveProductModifiers = (sku, links) => impl.saveProductModifiers(sku, links);
export const listStaff        = () => impl.listStaff();
export const ownerId          = () => impl.ownerId();
export const report           = (from, to) => impl.report(from, to);
export const reportOps        = (from, to) => impl.reportOps(from, to);
export const listPrepOrders   = () => impl.listPrepOrders();
export const setStage         = (id, stage) => impl.setStage(id, stage);
export const prepClaim        = (id) => impl.prepClaim(id);
export const ackEdit          = (id) => impl.ackEdit(id);
export const sendOut          = (id, driver) => impl.sendOut(id, driver);
/* Drivers (18_driver_tracking.sql) */
export const getDriverOrders  = () => impl.getDriverOrders();
export const setPhone         = (userId, phone) => impl.setPhone(userId, phone);
export const driverTake       = () => impl.driverTake();
export const assignDriver     = (id, driverId) => impl.assignDriver(id, driverId);
export const driverDelivered  = (id, photo, pos) => impl.driverDelivered(id, photo, pos);
export const driverReturned   = (pos) => impl.driverReturned(pos);
export const driverRefused    = (id, reason, pos) => impl.driverRefused(id, reason, pos);
export const refusedOrders    = () => impl.refusedOrders();
export const setPickup        = (id) => impl.setPickup(id);
export const pickupDone       = (id) => impl.pickupDone(id);
export const prepAdjust       = (id, lineNo, name, action, opts) => impl.prepAdjust(id, lineNo, name, action, opts);
export const prepAdjustments  = (orderId = null) => impl.prepAdjustments(orderId);
export const setCustomerName  = (id, name) => impl.setCustomerName(id, name);
export const prepFindProduct  = (digits) => impl.prepFindProduct(digits);
export const updateCustomer   = (id, fields) => impl.updateCustomer(id, fields);
export const saveCustomerAddress = (customerId, address) => impl.saveCustomerAddress(customerId, address);
export const hideCustomerAddress = (addressId) => impl.hideCustomerAddress(addressId);
export const closedOrders     = () => impl.closedOrders();
export const createCustomer   = (fields) => impl.createCustomer(fields);
export const linkLogin        = (token) => impl.linkLogin(token);
export const prepDeliveries   = () => impl.prepDeliveries();
export const driverPing       = (pos) => impl.driverPing(pos);
export const driverDevice     = (id, label) => impl.driverDevice(id, label);
export const driverDeviceAlerts = () => impl.driverDeviceAlerts();
export const driverDeviceSeen = (userId) => impl.driverDeviceSeen(userId);
export const driversNow       = () => impl.driversNow();
export const driverTrails     = () => impl.driverTrails();
export const adminDrivers     = () => impl.adminDrivers();
export const addDriver        = (name, phone) => impl.addDriver(name, phone);
export const newDriverLink    = (userId) => impl.newDriverLink(userId);
export const updateDriver     = (d) => impl.updateDriver(d);
export const branchPlace      = () => impl.branchPlace();
export const setBranchPlace   = (lat, lng) => impl.setBranchPlace(lat, lng);
export const listDrivers      = () => impl.listDrivers();
export const adminDelivery    = (id, what, driverId) => impl.adminDelivery(id, what, driverId);
export const changeDriver     = (id, driverId) => impl.changeDriver(id, driverId);   // 46: admin, wrong driver
/* «الحضور» (47): the call center punches in / out; the admin sees it. null = not installed yet. */
export const myShift          = () => impl.myShift();
export const startShift       = () => impl.startShift();
export const endShift         = () => impl.endShift();
export const attendance       = (from, to) => impl.attendance(from, to);
export const driverChanges    = (id) => impl.driverChanges(id);
export const getOrderDelivery = (id) => impl.getOrderDelivery(id);
export const deliveryReport   = (from, to) => impl.deliveryReport(from, to);
export const photoUrl         = (path) => impl.photoUrl(path);
export const chatSend         = (driverId, body, orderId) => impl.chatSend(driverId, body, orderId);
export const chatThread       = (driverId, after) => impl.chatThread(driverId, after);
export const chatUnread       = () => impl.chatUnread();
export const contactNumbers   = () => impl.contactNumbers();
export const saveContactNumber = (c) => impl.saveContactNumber(c);
export const draftSave        = (id, data, agentName) => impl.draftSave(id, data, agentName);
export const draftDelete      = (id) => impl.draftDelete(id);
export const draftList        = () => impl.draftList();
export const listPhones       = () => impl.listPhones();
export const editOrder        = (a) => impl.editOrder(a);
export const setStaff         = (a) => impl.setStaff(a);
export const getAreas         = () => impl.getAreas();          // includes inactive areas
export const getOrderStatuses = () => impl.getOrderStatuses();

/* Customers */
export const findCustomersByPhone      = (query) => impl.findCustomersByPhone(query);
export const findCustomersByExactPhone = (phone) => impl.findCustomersByExactPhone(phone);
export const suggestCustomersByPhone = (p) => impl.suggestCustomersByPhone(p);
export const listCustomerOrders        = (customerId, limit = 5) => impl.listCustomerOrders(customerId, limit);
export const listCustomerSummaries     = (opts) => impl.listCustomerSummaries(opts);   // customers page
export const getCustomerStats          = (customerId) => impl.getCustomerStats(customerId);
/* Blocked numbers (16_blocked_numbers.sql): Map phone → { source, by, at }; null = not installed */
export const getBlocked                = (phones) => impl.getBlocked(phones);
export const listBlocked               = () => impl.listBlocked();
export const setBlocked                = (phones, blocked) => impl.setBlocked(phones, blocked);
export const getCustomer               = (id) => impl.getCustomer(id);
export const findTodayOrdersByPhone    = (phone) => impl.findTodayOrdersByPhone(phone);
export const phoneBelongsToCustomer    = (phone) => impl.phoneBelongsToCustomer(phone);

/* Orders */
export const listOrders  = (opts) => impl.listOrders(opts);
export const orderLog    = (opts) => impl.orderLog(opts);
export const backupExport = () => impl.backupExport();
export const listBackups  = () => impl.listBackups();
export const getBackup    = (name) => impl.getBackup(name);
export const getOrder    = (id) => impl.getOrder(id);
export const createOrder = (draft) => impl.createOrder(draft);
export const cancelOrder = (orderId, reason, agent) => impl.cancelOrder(orderId, reason, agent);
export const reopenOrder = (orderId, agent) => impl.reopenOrder(orderId, agent);   // 49: a cancelled order comes back as «جديد»

/* Employee names (picked after signing in; managed in settings) */
export const getAgents = () => impl.getAgents();                 // includes inactive names
export const saveAgent = (agent) => impl.saveAgent(agent);

/* Delivery areas */
export const saveArea = (area) => impl.saveArea(area);

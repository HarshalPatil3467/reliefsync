from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime


# ==========================================================
# UNIVERSAL API RESPONSE WRAPPER
# ==========================================================

class APIResponse(BaseModel):
    success: bool = True
    data: Optional[Any] = None
    message: str = "Operation successful"
    error_code: Optional[str] = None


# ==========================================================
# USER & AUTH SCHEMAS
# ==========================================================

class UserBase(BaseModel):
    name: str
    email: str
    role: str = Field(..., description="admin | citizen | volunteer | shelter_manager | donor | ngo")
    phone: Optional[str] = None
    district: Optional[str] = "Thane"
    state: Optional[str] = "Maharashtra"


class UserCreate(UserBase):
    password: Optional[str] = "reliefsync123"
    status: Optional[str] = "ACTIVE"


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str = "reliefsync123"
    role: str  # citizen | donor | volunteer | ngo
    phone: Optional[str] = None
    district: Optional[str] = "Thane"
    state: Optional[str] = "Maharashtra"
    lat: Optional[float] = None
    lng: Optional[float] = None
    # Volunteer specific
    skills: Optional[List[str]] = None
    availability: Optional[str] = "IMMEDIATE"
    aadhaar_number: Optional[str] = None
    aadhaar_document: Optional[str] = None
    aadhaar_filename: Optional[str] = None
    specialization_document: Optional[str] = None
    specialization_filename: Optional[str] = None
    # NGO specific
    darpan_id: Optional[str] = None
    organization_name: Optional[str] = None
    specialization: Optional[str] = None


class LoginRequest(BaseModel):
    email: str
    password: str


class GoogleAuthRequest(BaseModel):
    credential: Optional[str] = None
    email: Optional[str] = None
    name: Optional[str] = None
    picture: Optional[str] = None
    google_id: Optional[str] = None
    role: Optional[str] = "citizen"


class UserStatusUpdate(BaseModel):
    status: str  # ACTIVE | REJECTED | PENDING_VERIFICATION
    notes: Optional[str] = None


class CreateShelterManagerRequest(BaseModel):
    name: str
    email: str
    password: str = "reliefsync123"
    phone: Optional[str] = None
    shelter_id: str
    district: Optional[str] = "Thane"
    state: Optional[str] = "Maharashtra"


class CreateIncidentOfficerRequest(BaseModel):
    name: str
    email: str
    password: str = "officer123"
    phone: Optional[str] = None
    district: Optional[str] = "Thane"
    state: Optional[str] = "Maharashtra"
    designation: Optional[str] = "Incident Commander"


class CreateVerificationAuthorityRequest(BaseModel):
    name: str
    email: str
    password: str = "verifier123"
    phone: Optional[str] = None
    district: Optional[str] = "Thane"
    state: Optional[str] = "Maharashtra"


class VolunteerVerificationDecision(BaseModel):
    decision: str = Field(..., description="APPROVE or REJECT")
    verifier_id: Optional[str] = None
    verifier_name: Optional[str] = None
    actor_role: Optional[str] = None
    notes: Optional[str] = None


class UserInDB(UserBase):
    id: str
    status: str = "ACTIVE"
    created_at: str


# ==========================================================
# DISASTER SCHEMAS
# ==========================================================

class DisasterCreate(BaseModel):
    name: str
    type: str = "Flood"
    severity: str = "HIGH"  # CRITICAL, HIGH, MEDIUM, LOW
    status: str = "ACTIVE"  # ACTIVE, CONTAINED, RESOLVED
    district: str = "Thane"
    state: str = "Maharashtra"
    location: Dict[str, float] = Field(default_factory=lambda: {"lat": 19.2183, "lng": 72.9781})
    description: Optional[str] = None
    affected_population: int = 150000
    alert_radius_km: float = 25.0
    assigned_officer_id: Optional[str] = None
    assigned_officer_name: Optional[str] = None
    assigned_officer_phone: Optional[str] = None
    assigned_officer_email: Optional[str] = None


class DisasterUpdate(BaseModel):
    name: Optional[str] = None
    severity: Optional[str] = None
    status: Optional[str] = None
    description: Optional[str] = None
    affected_population: Optional[int] = None
    assigned_officer_id: Optional[str] = None
    assigned_officer_name: Optional[str] = None
    assigned_officer_phone: Optional[str] = None
    assigned_officer_email: Optional[str] = None


class DisasterOfficerAssign(BaseModel):
    officer_id: str


class DisasterTerminateRequest(BaseModel):
    reason: Optional[str] = "Operations completed and area declared safe."
    terminated_by: Optional[str] = None
    actor_role: Optional[str] = None
    notify_stakeholders: bool = True


class DisasterGroundReportCreate(BaseModel):
    officer_id: Optional[str] = None
    officer_name: Optional[str] = None
    summary: str
    shelters_status_note: Optional[str] = None
    people_rescued: int = 0
    people_in_shelters: int = 0
    volunteers_on_ground: int = 0
    urgent_needs: Optional[str] = None
    road_accessibility: str = "PARTIAL"  # OPEN, PARTIAL, BLOCKED
    new_disaster_status: Optional[str] = None  # ACTIVE, CONTAINED, RESOLVED


# ==========================================================
# SHELTER SCHEMAS
# ==========================================================

class ShelterCreate(BaseModel):
    name: str
    district: str = "Thane"
    state: str = "Maharashtra"
    location: Dict[str, Any] = Field(
        default_factory=lambda: {"lat": 19.2183, "lng": 72.9781, "address": "Central Thane"}
    )
    capacity: int = 250
    occupancy: int = 120
    supplies: Dict[str, int] = Field(
        default_factory=lambda: {"food": 85, "water": 90, "medicine": 75, "blankets": 60}
    )
    status: str = "OPEN"  # OPEN, FULL, EVACUATING, CLOSED
    contact_person: Optional[str] = None
    contact_phone: Optional[str] = None


class ShelterBedUpdate(BaseModel):
    occupancy_change: Optional[int] = None
    new_occupancy: Optional[int] = None
    notes: Optional[str] = None


class ShelterSupplyUpdate(BaseModel):
    food_level: Optional[int] = None
    water_level: Optional[int] = None
    medicine_level: Optional[int] = None
    blankets_level: Optional[int] = None


class ShelterRoomCreate(BaseModel):
    floor_number: int = 0
    floor_name: Optional[str] = "Ground Floor"
    room_name: str
    room_type: str = "WARD"  # WARD, MEDICAL, STORAGE
    total_beds: int = 20
    filled_beds: int = 0
    assigned_volunteer_id: Optional[str] = None
    assigned_volunteer_name: Optional[str] = None


class ShelterRoomUpdate(BaseModel):
    floor_number: Optional[int] = None
    floor_name: Optional[str] = None
    room_name: Optional[str] = None
    room_type: Optional[str] = None
    total_beds: Optional[int] = None
    filled_beds: Optional[int] = None
    assigned_volunteer_id: Optional[str] = None
    assigned_volunteer_name: Optional[str] = None


class ShelterStorageStockAdd(BaseModel):
    item_name: str
    category: str = "Food"
    quantity: int = 50
    unit: str = "Units"


class RoomMaterialRequestCreate(BaseModel):
    room_id: str
    room_name: Optional[str] = None
    requested_by_id: Optional[str] = None
    requested_by_name: Optional[str] = None
    item_name: str
    quantity: int = 10
    unit: str = "Units"
    urgency: str = "HIGH"
    notes: Optional[str] = None


class RoomMaterialRequestDecision(BaseModel):
    decision: str  # APPROVE | REJECT
    actor_id: Optional[str] = None
    actor_name: Optional[str] = None
    notes: Optional[str] = None


class ShelterPeerHelpCreate(BaseModel):
    to_shelter_id: str
    help_type: str = "Supplies"  # Supplies, Beds / Overflow, Medical Staff, Volunteers
    details: str
    quantity: int = 10
    urgency: str = "HIGH"
    requested_by_name: Optional[str] = None


class ShelterPeerHelpDecision(BaseModel):
    decision: str  # ACCEPT | DECLINE | FULFILLED
    actor_name: Optional[str] = None
    notes: Optional[str] = None


# ==========================================================
# VOLUNTEER SCHEMAS
# ==========================================================

class VolunteerCreate(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    district: str = "Thane"
    state: str = "Maharashtra"
    status: str = "AVAILABLE"  # AVAILABLE, ON_DUTY, INACTIVE
    skills: List[str] = Field(default_factory=lambda: ["First Aid", "Evacuation"])
    location: Dict[str, float] = Field(default_factory=lambda: {"lat": 19.2183, "lng": 72.9781})


class VolunteerDutyToggle(BaseModel):
    status: str = Field(..., description="AVAILABLE | ON_DUTY | INACTIVE")
    password: Optional[str] = None


class VolunteerGeoMessageRequest(BaseModel):
    title: Optional[str] = "Urgent Field Deployment Notice"
    message: str
    lat: Optional[float] = None
    lng: Optional[float] = None
    radius_km: float = 25.0
    district: Optional[str] = None
    specialization: Optional[str] = None
    sender_id: Optional[str] = None
    sender_name: Optional[str] = None
    actor_role: Optional[str] = None


# ==========================================================
# INVENTORY SCHEMAS
# ==========================================================

class InventoryItemCreate(BaseModel):
    name: str
    category: str = "Food"  # Food, Water, Medical, Shelter, Sanitation, Clothing
    available: int = 100
    reserved: int = 0
    unit: str = "Units"
    min_threshold: int = 20
    warehouse_location: str = "Thane Central Warehouse"
    district: str = "Thane"
    state: str = "Maharashtra"
    location: Dict[str, float] = Field(default_factory=lambda: {"lat": 19.2183, "lng": 72.9781})


class StockInRequest(BaseModel):
    item_id: str
    quantity: int
    donor_source: Optional[str] = "Relief Central Logistics"
    notes: Optional[str] = None


class StockOutRequest(BaseModel):
    item_id: str
    quantity: int
    destination_type: str = "Shelter"  # Shelter, Citizen, Field Unit
    destination_name: str
    reason: Optional[str] = None


# ==========================================================
# CITIZEN EMERGENCY REQUEST (SOS) SCHEMAS
# ==========================================================

class CitizenRequestCreate(BaseModel):
    citizen_name: str
    phone: str
    category: str = "Rescue"  # Rescue, Medical, Food & Water, Shelter
    severity: str = "CRITICAL"  # CRITICAL, HIGH, MEDIUM, LOW
    people_affected: int = 1
    location: Dict[str, Any] = Field(
        default_factory=lambda: {"lat": 19.2183, "lng": 72.9781, "address": "Thane Station Area"}
    )
    district: str = "Thane"
    notes: Optional[str] = None


class CitizenRequestStatusUpdate(BaseModel):
    status: str = Field(..., description="PENDING | VERIFIED | IN_PROGRESS | RESOLVED | REJECTED")
    assigned_volunteer_id: Optional[str] = None
    assigned_volunteer_name: Optional[str] = None
    notes: Optional[str] = None


# ==========================================================
# DONATION SCHEMAS
# ==========================================================

class DonationCreate(BaseModel):
    donor_name: str
    donor_email: str
    donor_phone: Optional[str] = None
    disaster_id: Optional[str] = "d1"
    disaster_name: Optional[str] = "Maharashtra Coastal & Thane Flood Surge"
    donation_type: str = "material"  # material, monetary
    amount_inr: Optional[float] = 0.0
    items: List[Dict[str, Any]] = Field(default_factory=list)
    message: Optional[str] = None


# ==========================================================
# DISTRIBUTION & LOGISTICS SCHEMAS
# ==========================================================

class DistributionCreate(BaseModel):
    origin_warehouse: str = "Thane Central Warehouse"
    destination_type: str = "Shelter"  # Shelter, Citizen
    destination_id: str
    destination_name: str
    items: List[Dict[str, Any]]  # [{"item_id": "...", "name": "...", "quantity": 100, "unit": "Packets"}]
    transporter_name: Optional[str] = "Quick Response Logistics Unit"
    notes: Optional[str] = None


class DistributionStatusUpdate(BaseModel):
    status: str = Field(..., description="DRAFTED | IN_TRANSIT | DELIVERED | CANCELLED")
    notes: Optional[str] = None


# ==========================================================
# 5 KM HAZARD ALERT SCHEMAS
# ==========================================================

class HazardAlertCreate(BaseModel):
    hazard_type: str  # Flood, Cyclone, Landslide, Tsunami, Wildfire
    severity: str = "HIGH"
    score: int
    epicenter: Dict[str, Any]  # {"lat": 19.2183, "lng": 72.9781, "district": "Thane", "state": "Maharashtra"}
    radius_km: float = 5.0
    title: str
    message: str


# ==========================================================
# SHELTER BED-PATIENT & MISSING PERSON REGISTRY SCHEMAS
# ==========================================================

class ShelterRoomAddBeds(BaseModel):
    add_beds: int = 1


class ShelterBedPatientCreate(BaseModel):
    bed_number: Optional[str] = None
    patient_name: str
    age: Optional[int] = None
    gender: Optional[str] = "Other"
    phone_or_contact: Optional[str] = None
    condition: str = "STABLE"  # STABLE | CRITICAL | INJURED | RECOVERING | REFUGEE
    notes: Optional[str] = None
    recorded_by_id: Optional[str] = None
    recorded_by_name: Optional[str] = None


class ShelterBedPatientUpdate(BaseModel):
    patient_name: Optional[str] = None
    age: Optional[int] = None
    gender: Optional[str] = None
    phone_or_contact: Optional[str] = None
    condition: Optional[str] = None
    status: Optional[str] = None  # OCCUPIED | AVAILABLE
    notes: Optional[str] = None


class MissingPersonCreate(BaseModel):
    name: str
    age: Optional[int] = None
    gender: Optional[str] = "Other"
    last_seen_location: Optional[str] = None
    reporter_name: Optional[str] = None
    reporter_phone: Optional[str] = None
    disaster_id: Optional[str] = None
    notes: Optional[str] = None


class MissingPersonStatusUpdate(BaseModel):
    status: str  # MISSING | FOUND_IN_SHELTER | RESCUED
    found_shelter_id: Optional[str] = None
    found_shelter_name: Optional[str] = None
    found_bed_number: Optional[str] = None
    notes: Optional[str] = None


class DisasterVolunteerResponseRequest(BaseModel):
    volunteer_id: str
    decision: str  # ACCEPT | DECLINE


class ShelterInventoryRequestCreate(BaseModel):
    shelter_id: str
    shelter_name: Optional[str] = None
    requested_by_name: Optional[str] = None
    items: List[Dict[str, Any]]
    urgency: str = "HIGH"
    notes: Optional[str] = None


class InventoryApproveDispatchRequest(BaseModel):
    driver_id: str
    driver_name: Optional[str] = None
    vehicle_number: Optional[str] = None
    notes: Optional[str] = None


class DriverDispatchDeclarationRequest(BaseModel):
    driver_id: Optional[str] = None
    driver_name: Optional[str] = None
    vehicle_number: Optional[str] = None
    dispatch_photo: str
    driver_signature: str
    declaration_text: str
    accepted_declaration: bool = True


class VolunteerPreferencesUpdate(BaseModel):
    willingness: Optional[str] = None  # ON_FIELD | SHELTER_OR_INVENTORY | ANY
    gender: Optional[str] = None  # Female | Male | Other


class DisasterDeployVolunteerRequest(BaseModel):
    volunteer_id: str
    mode: str = "ON_FIELD"  # ON_FIELD | INVENTORY_SAFETY | SHELTER
    warehouse_location: Optional[str] = None
    notes: Optional[str] = None


class PatientInquiryCreate(BaseModel):
    from_id: Optional[str] = None
    from_name: str
    from_role: str = "shelter_manager"
    to_shelter_id: Optional[str] = "ALL"  # "ALL" or specific shelter_id
    patient_name: str
    notes: Optional[str] = None


class PatientInquiryResponse(BaseModel):
    status: str  # AVAILABLE_HERE | NOT_HERE
    responding_shelter_id: Optional[str] = None
    responding_shelter_name: Optional[str] = None
    bed_or_room_info: Optional[str] = None
    responded_by_name: Optional[str] = None


class RoleMessageCreate(BaseModel):
    sender_id: Optional[str] = None
    sender_name: str
    sender_role: str
    sender_shelter_id: Optional[str] = None
    target_type: str  # ALL | ALL_SHELTERS | SHELTER | INVENTORY | ROOM | VOLUNTEER | SHELTER_MANAGER | INCIDENT_OFFICER
    target_id: Optional[str] = None
    target_name: Optional[str] = None
    disaster_id: Optional[str] = None
    title: Optional[str] = None
    message: str
    photo: Optional[str] = None


class NGODisasterJoinRequest(BaseModel):
    ngo_id: str
    ngo_name: str
    darpan_id: Optional[str] = None
    team_size: int = 10
    supply_pledge: Optional[str] = None
    support_type: str = "FIELD_AID"  # FIELD_AID | SHELTER_SUPPORT | INVENTORY_SUPPLY


class NGOPrivateMemberCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    role_in_team: str = "Field Relief"


class NGOTaskAssignRequest(BaseModel):
    ngo_id: str
    sector_or_shelter: str
    instructions: Optional[str] = None


class NGOAidRequestCreate(BaseModel):
    request_type: str = "RELIEF_MATERIAL"  # RELIEF_MATERIAL | NGO_VOLUNTEERS
    title: str
    quantity: int = 1
    target_sector_or_shelter: str
    notes: Optional[str] = None
    requested_by_name: Optional[str] = None


class NGOAidRequestRespond(BaseModel):
    ngo_id: str
    ngo_name: str
    darpan_id: Optional[str] = None
    action: str  # ACCEPT | DELIVERED | VERIFY_COMPLETE
    note: Optional[str] = None


class RazorpayOrderRequest(BaseModel):
    amount_inr: float
    donor_name: str
    donor_email: str
    donor_phone: Optional[str] = None
    disaster_id: Optional[str] = None
    disaster_name: Optional[str] = None
    message: Optional[str] = None


class RazorpayVerifyRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    donor_name: str
    donor_email: str
    donor_phone: Optional[str] = None
    amount_inr: float
    disaster_id: Optional[str] = None
    disaster_name: Optional[str] = None
    message: Optional[str] = None

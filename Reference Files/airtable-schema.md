# Airtable Schema Configuration

## Base Structure

### 1. **Clients Table**
Primary table for client information.

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| Client ID | Single Line Text | Primary field, Formula: `"CLI-" & RECORD_ID()` |
| First Name | Single Line Text | Required |
| Last Name | Single Line Text | Required |
| Full Name | Formula | `{First Name} & " " & {Last Name}` |
| Email | Email | Required, Unique |
| Phone | Phone Number | |
| Company | Single Line Text | |
| Address | Long Text | |
| City | Single Line Text | |
| State | Single Select | US States |
| Zip | Single Line Text | |
| Created | Created Time | |
| Last Modified | Last Modified Time | |
| Matters | Link to Another Record | Links to Matters table |
| Total Matters | Count | Count of linked Matters |
| Status | Single Select | Active, Inactive, Prospect |
| Notes | Long Text | Rich text enabled |

### 2. **Matters Table**
Primary table for legal matters.

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| Matter ID | Single Line Text | Primary field, Formula: `"MAT-" & RECORD_ID()` |
| Client | Link to Another Record | Links to Clients table, Required |
| Client Name | Lookup | From Client → Full Name |
| Description | Long Text | Required, Rich text |
| Matter Type | Single Select | Business, Personal, Both |
| Urgency | Single Select | Low, Normal, High, Critical |
| Services Needed | Multiple Select | Review Documents/Situation, Respond to Documents/Inquiry, Provide Strategy/Guidance, Respond to Legal Action, Initiate Informal Action, Initiate Formal Action |
| Strategy | Single Select | Aggressive, Neutral/Fair, Passive, Other |
| Budget Range | Single Select | Under $2,500, $2,500-$5,000, $5,000-$10,000, $10,000-$25,000, Over $25,000, Discuss with attorney |
| Desired Actions | Long Text | |
| Intake Method | Single Select | Form, AI Chat |
| Status | Single Select | New, Draft, In Review, Assigned, In Progress, On Hold, Completed, Archived |
| Assigned Attorney | Link to Another Record | Links to Attorneys table |
| Documents | Attachment | Multiple attachments allowed |
| Created | Created Time | |
| Last Modified | Last Modified Time | |
| Due Date | Date | |
| Completion Date | Date | |
| Draft Data | Long Text | JSON storage for drafts |
| AI Conversation | Long Text | Stores AI chat history |
| Internal Notes | Long Text | Rich text, for attorney notes |
| Client Communications | Link to Another Record | Links to Communications table |
| Time Entries | Link to Another Record | Links to Time Tracking table |
| Total Hours | Rollup | SUM of Time Entries hours |
| Estimated Hours | Number | |

### 3. **Attorneys Table**
Staff/attorney management.

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| Attorney ID | Formula | `"ATT-" & RECORD_ID()` |
| Name | Single Line Text | Primary field |
| Email | Email | Required |
| Phone | Phone Number | |
| Bar Number | Single Line Text | |
| Specializations | Multiple Select | Various legal specializations |
| Status | Single Select | Active, Inactive, On Leave |
| Assigned Matters | Link to Another Record | Links to Matters table |
| Active Matters | Rollup | COUNT where Status != "Completed" |
| Capacity | Number | Max concurrent matters |
| Availability | Formula | `{Capacity} - {Active Matters}` |

### 4. **Communications Table**
Track all client communications.

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| Communication ID | Formula | `"COM-" & RECORD_ID()` |
| Matter | Link to Another Record | Links to Matters table |
| Client | Lookup | From Matter → Client |
| Type | Single Select | Email, Phone, Meeting, Document, Other |
| Direction | Single Select | Incoming, Outgoing |
| Subject | Single Line Text | |
| Content | Long Text | Rich text |
| Date | Date & Time | |
| Attachments | Attachment | |
| Created By | Collaborator | |

### 5. **Time Tracking Table**
For billing and time management.

| Field Name | Field Type | Configuration |
|------------|------------|---------------|
| Entry ID | Formula | `"TIME-" & RECORD_ID()` |
| Matter | Link to Another Record | Links to Matters table |
| Attorney | Link to Another Record | Links to Attorneys table |
| Date | Date | |
| Hours | Number | Decimal, 0.25 minimum |
| Description | Long Text | |
| Billable | Checkbox | Default: true |
| Rate | Currency | |
| Total | Formula | `{Hours} * {Rate}` |
| Status | Single Select | Draft, Approved, Billed, Paid |

## Automations to Configure

### 1. **New Matter Alert**
- Trigger: When record created in Matters table
- Action: Send email to admin with matter details
- Action: Create initial communication record

### 2. **Client ID Assignment**
- Trigger: When record created in Clients table without Client ID
- Action: Generate and assign unique Client ID

### 3. **Matter ID Assignment**
- Trigger: When record created in Matters table without Matter ID
- Action: Generate and assign unique Matter ID

### 4. **Status Updates**
- Trigger: When Status field changes in Matters table
- Action: Log change in Communications table
- Action: Send notification email to client (if configured)

### 5. **Document Upload Notification**
- Trigger: When Documents field updated in Matters table
- Action: Notify assigned attorney
- Action: Log in Communications table

### 6. **Draft Auto-Save**
- Trigger: Every hour for records with Status = "Draft"
- Action: Update Last Modified timestamp
- Action: Send reminder if draft > 7 days old

## Views to Create

### Clients Table Views:
1. **All Clients** - Grid view, sorted by Last Name
2. **Active Clients** - Filtered by Status = "Active"
3. **Recent Clients** - Sorted by Created, last 30 days
4. **By Company** - Grouped by Company field

### Matters Table Views:
1. **All Matters** - Grid view, sorted by Created desc
2. **New Matters** - Filtered by Status = "New"
3. **Urgent Matters** - Filtered by Urgency = "High" or "Critical"
4. **My Matters** - Filtered by Assigned Attorney = current user
5. **Drafts** - Filtered by Status = "Draft"
6. **By Client** - Grouped by Client
7. **By Attorney** - Grouped by Assigned Attorney
8. **This Week** - Created in last 7 days
9. **Kanban Board** - Kanban view grouped by Status

## Integration Keys

### API Configuration:
```javascript
const AIRTABLE_CONFIG = {
    baseId: 'YOUR_BASE_ID', // Replace with actual base ID
    apiKey: 'YOUR_API_KEY', // Use OAuth2 in production
    tables: {
        clients: 'tblXXXXXXXXXXXX', // Replace with actual table ID
        matters: 'tblYYYYYYYYYYYY', // Replace with actual table ID
        attorneys: 'tblZZZZZZZZZZZZ', // Replace with actual table ID
        communications: 'tblAAAAAAAAAAAAAA', // Replace with actual table ID
        timeTracking: 'tblBBBBBBBBBBBBB' // Replace with actual table ID
    }
};
```

### Webhook URLs:
```javascript
const WEBHOOK_URLS = {
    matterIntake: 'https://your-n8n-instance.com/webhook/matter-intake',
    aiChat: 'https://your-n8n-instance.com/webhook/ai-chat',
    fileUpload: 'https://your-n8n-instance.com/webhook/file-upload',
    saveProgress: 'https://your-n8n-instance.com/webhook/save-progress'
};
```

## Security Considerations

1. **API Keys**: Never expose API keys in client-side code
2. **OAuth2**: Use OAuth2 for production deployments
3. **CORS**: Configure proper CORS headers in n8n
4. **Rate Limiting**: Implement rate limiting on webhooks
5. **Data Validation**: Validate all input data before processing
6. **Encryption**: Use HTTPS for all API communications
7. **Backup**: Regular automated backups of Airtable data
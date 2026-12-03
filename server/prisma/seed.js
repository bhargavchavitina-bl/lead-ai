import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';
import { buildDefaultIcpData } from '../src/services/research/icpDefaults.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to run development seed script in production environment.');
  process.exit(1);
}

const prisma = new PrismaClient();

const DEV_USER_EMAIL = 'alex.rivera@leadzap.example.com';
const DEV_USER_PASSWORD = process.env.DEV_SEED_PASSWORD || 'LeadZapDev2026!';

async function seed() {
  const existingUser = await prisma.user.findUnique({
    where: { email: DEV_USER_EMAIL },
  });

  if (existingUser) {
    const [existingLeadsCount, existingIcpCount] = await Promise.all([
      prisma.lead.count({ where: { userId: existingUser.id } }),
      prisma.icpProfile.count({ where: { userId: existingUser.id } }),
    ]);

    if (existingIcpCount === 0) {
      await prisma.icpProfile.create({
        data: buildDefaultIcpData(existingUser.id),
      });
    }

    if (existingLeadsCount > 0) {
      console.log(`Seed skipped: development workspace already populated for ${DEV_USER_EMAIL} (${existingLeadsCount} leads).`);
      return;
    }
  }

  const passwordHash = await bcrypt.hash(DEV_USER_PASSWORD, 12);

  const user = existingUser
    ? existingUser
    : await prisma.user.create({
        data: {
          name: 'Alex Rivera',
          email: DEV_USER_EMAIL,
          passwordHash,
          workspaceName: 'Lead Zap Studio (Dev)',
          timezone: 'America/Chicago',
          dateFormat: 'YYYY-MM-DD',
          settingsJson: {
            email: {
              senderName: 'Alex Rivera',
              senderAddress: 'alex.rivera@leadzap.example.com',
              replyToAddress: 'growth@leadzap.example.com',
              signature: 'Best,\nAlex Rivera — Lead Zap Automation',
              trackOpensDemo: true,
            },
            ai: {
              preferredModel: 'gemini-2.5-flash (Planned — Phase 4)',
              temperature: '0.3',
              maxOutputTokens: '2048',
            },
            limits: {
              dailyEmailLimit: 35,
              dailyLeadLimit: 50,
              maxFollowUpsPerLead: 3,
              maxAgentActionsPerHour: 40,
              requireApprovalOverThreshold: false,
            },
            notifications: {
              interestedLead: true,
              replyReceived: true,
              errorAlert: true,
              agentCompleted: true,
            },
          },
        },
      });

  await prisma.agentConfiguration.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      agentName: 'Atlas B2B Scout v1',
      status: 'PAUSED',
      goal: 'Discover & qualify 25 FinOps and Supply Chain B2B leads',
      targetIndustry: 'FinTech & SaaS, Logistics',
      targetCountry: 'United States, Canada, United Kingdom',
      companySize: '50-500 employees',
      targetCustomerProfile:
        'VP Finance, Controller, Director of Operations using legacy spreadsheets alongside ERP/TMS tools',
      servicesOffered:
        'Custom AI workflow automation, document triage, and bounded operational agents',
      targetLeadCount: 25,
      workingHours: { start: '08:00', end: '18:00' },
    },
  });

  const existingIcp = await prisma.icpProfile.findFirst({
    where: { userId: user.id, isDefault: true },
  });
  if (!existingIcp) {
    await prisma.icpProfile.create({
      data: buildDefaultIcpData(user.id),
    });
  }

  const campaignSeeds = [
    {
      key: 'camp-1',
      name: 'Q4 FinOps AI Automation',
      description: 'Targeting mid-market SaaS finance leaders struggling with manual invoice reconciliation.',
      status: 'ACTIVE',
      targetIndustry: 'FinTech & SaaS',
      targetCountry: 'United States',
      companySize: '50-500',
      minimumLeadScore: 75,
      dailyEmailLimit: 35,
      goal: 'Book 15 discovery calls',
      emailTone: 'Consultative',
      followUpCount: 3,
      followUpDelayDays: 3,
    },
    {
      key: 'camp-2',
      name: 'Supply Chain Ops Copilot',
      description: 'Outreach to regional logistics and freight coordinators handling high-volume quoting.',
      status: 'ACTIVE',
      targetIndustry: 'Logistics',
      targetCountry: 'United States',
      companySize: '200-1000',
      minimumLeadScore: 72,
      dailyEmailLimit: 25,
      goal: 'Qualify 12 ops workflow pilots',
      emailTone: 'Direct & Analytical',
      followUpCount: 3,
      followUpDelayDays: 4,
    },
    {
      key: 'camp-3',
      name: 'Healthcare Intake Triage',
      description: 'AI document routing and patient intake automation for clinic operators.',
      status: 'PAUSED',
      targetIndustry: 'HealthTech',
      targetCountry: 'Canada',
      companySize: '100-500',
      minimumLeadScore: 80,
      dailyEmailLimit: 20,
      goal: 'Secure 8 executive demos',
      emailTone: 'Empathetic & Compliance-Focused',
      followUpCount: 2,
      followUpDelayDays: 5,
    },
    {
      key: 'camp-4',
      name: 'Legal Document Workflow AI',
      description: 'Automated contract review and clause extraction outreach for corporate law firms.',
      status: 'READY',
      targetIndustry: 'LegalTech',
      targetCountry: 'United Kingdom',
      companySize: '20-200',
      minimumLeadScore: 74,
      dailyEmailLimit: 20,
      goal: 'Launch initial UK outbound batch',
      emailTone: 'Executive Brief',
      followUpCount: 2,
      followUpDelayDays: 4,
    },
    {
      key: 'camp-5',
      name: 'Retail Inventory Forecasting',
      description: 'Demand planning and supplier reorder automation for multi-channel e-commerce brands.',
      status: 'COMPLETED',
      targetIndustry: 'E-Commerce',
      targetCountry: 'Germany',
      companySize: '100-500',
      minimumLeadScore: 70,
      dailyEmailLimit: 30,
      goal: 'Close Q4 pilot cohort',
      emailTone: 'ROI-Driven',
      followUpCount: 3,
      followUpDelayDays: 3,
    },
  ];

  const campaignMap = new Map();
  for (const { key, ...data } of campaignSeeds) {
    const created = await prisma.campaign.create({
      data: { ...data, userId: user.id },
    });
    campaignMap.set(key, created);
  }

  const companyAndLeadSeeds = [
    {
      key: 'lead-1',
      campaignKey: 'camp-1',
      company: {
        name: 'LedgerPulse Systems',
        website: 'https://ledgerpulse.example.com',
        industry: 'FinTech & SaaS',
        location: 'Austin, TX',
        country: 'United States',
        companySize: '180 employees',
        description: 'B2B recurring SaaS billing and spend visibility platform.',
        businessModel: 'Recurring SaaS subscription & billing analytics',
        technologies: ['NetSuite', 'Stripe', 'Snowflake', 'Slack'],
        painPoints: [
          'Manual month-end reconciliation across Stripe and NetSuite',
          'Slow exception routing between billing ops and account managers',
        ],
        automationOpportunities:
          'Deploy an automated reconciliation triage workflow that flags mismatches in Slack.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Company Snapshot (Seed)', url: 'https://example.com/ledgerpulse' }],
      },
      lead: {
        firstName: 'Hannah',
        lastName: 'Vance',
        email: 'h.vance@ledgerpulse.example.com',
        jobTitle: 'VP of Finance Operations',
        leadScore: 92,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'INTERESTED',
        source: 'Seed Dataset',
        qualificationExplanation: 'High ICP match: 180-person SaaS team scaling multi-entity billing.',
        daysAgo: 3,
      },
    },
    {
      key: 'lead-2',
      campaignKey: 'camp-1',
      company: {
        name: 'ClearGrid Billing',
        website: 'https://cleargrid.example.com',
        industry: 'FinTech & SaaS',
        location: 'Chicago, IL',
        country: 'United States',
        companySize: '260 employees',
        description: 'Usage-based metering infrastructure for cloud vendors.',
        businessModel: 'Metered infrastructure SaaS',
        technologies: ['QuickBooks Enterprise', 'HubSpot', 'BigQuery'],
        painPoints: ['Customer invoice disputes take 4+ business days to investigate'],
        automationOpportunities: 'AI invoice dispute triage attached to billing tickets.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Company Profile (Seed)', url: 'https://example.com/cleargrid' }],
      },
      lead: {
        firstName: 'Marcus',
        lastName: 'Chen',
        email: 'm.chen@cleargrid.example.com',
        jobTitle: 'Chief Financial Officer',
        leadScore: 89,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'MEETING',
        source: 'Seed Dataset',
        qualificationExplanation: 'Strong operational urgency after Series B growth.',
        daysAgo: 4,
      },
    },
    {
      key: 'lead-3',
      campaignKey: 'camp-2',
      company: {
        name: 'NorthStar Freightways',
        website: 'https://northstarfreight.example.com',
        industry: 'Logistics',
        location: 'Columbus, OH',
        country: 'United States',
        companySize: '420 employees',
        description: 'Regional LTL and cold-chain freight brokerage.',
        businessModel: 'Freight brokerage & cold-chain dispatch',
        technologies: ['McLeod TMS', 'Microsoft 365', 'Power BI'],
        painPoints: ['Dispatchers manually extract lane details from broker emails'],
        automationOpportunities: 'Email-to-TMS quote extraction drafting carrier bids.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Freight Directory (Seed)', url: 'https://example.com/northstar' }],
      },
      lead: {
        firstName: 'Devon',
        lastName: 'Brooks',
        email: 'd.brooks@northstarfreight.example.com',
        jobTitle: 'Director of Dispatch Operations',
        leadScore: 86,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'CONTACTED',
        source: 'Seed Dataset',
        qualificationExplanation: 'High daily spot-quote email volume fits automation ICP.',
        daysAgo: 3,
      },
    },
    {
      key: 'lead-4',
      campaignKey: 'camp-2',
      company: {
        name: 'HarborLine Cargo',
        website: 'https://harborline.example.com',
        industry: 'Logistics',
        location: 'Savannah, GA',
        country: 'United States',
        companySize: '610 employees',
        description: 'Port drayage and container customs forwarding.',
        businessModel: 'Port logistics & customs brokerage',
        technologies: ['CargoWise', 'SAP', 'Zendesk'],
        painPoints: ['Manual bill-of-lading verification across carrier portals'],
        automationOpportunities: 'Automated manifest validation and proactive ETA updates.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Logistics Note (Seed)', url: 'https://example.com/harborline' }],
      },
      lead: {
        firstName: 'Elena',
        lastName: 'Rostova',
        email: 'e.rostova@harborline.example.com',
        jobTitle: 'Head of Supply Chain Systems',
        leadScore: 84,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        source: 'Seed Dataset',
        qualificationExplanation: 'High document density across 4 East Coast ports.',
        daysAgo: 2,
      },
    },
    {
      key: 'lead-5',
      campaignKey: 'camp-1',
      company: {
        name: 'MetricBridge Cloud',
        website: 'https://metricbridge.example.com',
        industry: 'FinTech & SaaS',
        location: 'Seattle, WA',
        country: 'United States',
        companySize: '140 employees',
        description: 'Developer observability and cloud spend analytics.',
        businessModel: 'Enterprise SaaS annual subscriptions',
        technologies: ['Sage Intacct', 'Salesforce', 'Looker'],
        painPoints: ['Manual review of Salesforce order forms before invoicing'],
        automationOpportunities: 'Contract-to-invoice verification workflow.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'SaaS Profile (Seed)', url: 'https://example.com/metricbridge' }],
      },
      lead: {
        firstName: 'Priya',
        lastName: 'Nair',
        email: 'p.nair@metricbridge.example.com',
        jobTitle: 'Controller',
        leadScore: 81,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'CONTACTED',
        source: 'Seed Dataset',
        qualificationExplanation: 'Fits mid-market SaaS finance profile.',
        daysAgo: 2,
      },
    },
    {
      key: 'lead-6',
      campaignKey: 'camp-3',
      company: {
        name: 'Veridian Clinic Group',
        website: 'https://veridianclinic.example.com',
        industry: 'HealthTech',
        location: 'Toronto, ON',
        country: 'Canada',
        companySize: '310 employees',
        description: 'Outpatient diagnostics & telehealth clinic network.',
        businessModel: 'Multi-clinic diagnostic services',
        technologies: ['Athenahealth', 'Twilio', 'HubSpot'],
        painPoints: ['Referral packet triage backlog averaging 36 hours'],
        automationOpportunities: 'Structured referral extraction and missing-doc alerts.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Health Network (Seed)', url: 'https://example.com/veridian' }],
      },
      lead: {
        firstName: 'Samuel',
        lastName: 'Okafor',
        email: 's.okafor@veridianclinic.example.com',
        jobTitle: 'Chief Operating Officer',
        leadScore: 88,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        source: 'Seed Dataset',
        qualificationExplanation: 'Operates 14 clinics with high referral intake volume.',
        daysAgo: 2,
      },
    },
    {
      key: 'lead-7',
      campaignKey: 'camp-3',
      company: {
        name: 'MedRoute Diagnostics',
        website: 'https://medroute.example.com',
        industry: 'HealthTech',
        location: 'Montreal, QC',
        country: 'Canada',
        companySize: '215 employees',
        description: 'Regional mobile lab diagnostics & clinic scheduling.',
        businessModel: 'Mobile lab dispatch & clinic integration',
        technologies: ['Cerner', 'ServiceNow', 'Microsoft Teams'],
        painPoints: ['Bilingual intake routing errors delay mobile phlebotomy dispatch'],
        automationOpportunities: 'Bilingual document classification and status alerts.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'HealthTech Snapshot (Seed)', url: 'https://example.com/medroute' }],
      },
      lead: {
        firstName: 'Claire',
        lastName: 'Tremblay',
        email: 'c.tremblay@medroute.example.com',
        jobTitle: 'Director of Patient Access',
        leadScore: 79,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'CONTACTED',
        source: 'Seed Dataset',
        qualificationExplanation: 'Bilingual intake workflow challenge fits target scope.',
        daysAgo: 2,
      },
    },
    {
      key: 'lead-8',
      campaignKey: 'camp-4',
      company: {
        name: 'Alder & Finch Corporate Law',
        website: 'https://alderfinch.example.com',
        industry: 'LegalTech',
        location: 'London',
        country: 'United Kingdom',
        companySize: '95 employees',
        description: 'Mid-market M&A and commercial SaaS contracting practice.',
        businessModel: 'B2B legal advisory & commercial contracting',
        technologies: ['iManage', 'Microsoft Word', 'Clio'],
        painPoints: ['Junior associates spend 12+ hours weekly on standard NDA playbook checks'],
        automationOpportunities: 'Playbook-grounded contract risk summary generation.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'UK Legal Directory (Seed)', url: 'https://example.com/alderfinch' }],
      },
      lead: {
        firstName: 'Oliver',
        lastName: 'Bennett',
        email: 'o.bennett@alderfinch.example.com',
        jobTitle: 'Managing Partner',
        leadScore: 83,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'NEW',
        source: 'Seed Dataset',
        qualificationExplanation: 'High-frequency NDA and MSA redlining practice.',
        daysAgo: 1,
      },
    },
    {
      key: 'lead-9',
      campaignKey: 'camp-4',
      company: {
        name: 'Thames Counsel Partners',
        website: 'https://thamescounsel.example.com',
        industry: 'LegalTech',
        location: 'Manchester',
        country: 'United Kingdom',
        companySize: '65 employees',
        description: 'Commercial vendor contracting & GDPR compliance advisory.',
        businessModel: 'Compliance & vendor contract services',
        technologies: ['NetDocuments', 'HubSpot', 'Slack'],
        painPoints: ['Repetitive DPA clause comparisons across client vendor lists'],
        automationOpportunities: 'Automated DPA gap-analysis matrix builder.',
        researchStatus: 'IN_PROGRESS',
        sources: [{ label: 'UK Firm Profile (Seed)', url: 'https://example.com/thamescounsel' }],
      },
      lead: {
        firstName: 'Sophia',
        lastName: 'Patel',
        email: 's.patel@thamescounsel.example.com',
        jobTitle: 'Head of Legal Operations',
        leadScore: 76,
        qualificationStatus: 'PENDING',
        leadStatus: 'RESEARCHING',
        source: 'Seed Dataset',
        qualificationExplanation: 'Dedicated Legal Ops lead indicates strong pilot readiness.',
        daysAgo: 1,
      },
    },
    {
      key: 'lead-10',
      campaignKey: 'camp-5',
      company: {
        name: 'Kestrel Goods GmbH',
        website: 'https://kestrelgoods.example.com',
        industry: 'E-Commerce',
        location: 'Munich',
        country: 'Germany',
        companySize: '240 employees',
        description: 'Direct-to-consumer outdoor & home equipment across EU.',
        businessModel: 'Multi-warehouse D2C e-commerce',
        technologies: ['Shopify Plus', 'SAP Business One', 'Klaviyo'],
        painPoints: ['Stockouts on top seasonal SKUs during promotional spikes'],
        automationOpportunities: 'Automated SKU reorder suggestions factoring supplier variance.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'EU Commerce Index (Seed)', url: 'https://example.com/kestrel' }],
      },
      lead: {
        firstName: 'Lukas',
        lastName: 'Weber',
        email: 'l.weber@kestrelgoods.example.com',
        jobTitle: 'VP of Supply & Inventory',
        leadScore: 90,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'CLOSED',
        source: 'Seed Dataset',
        qualificationExplanation: 'Multi-warehouse SKU velocity mismatch created immediate need.',
        daysAgo: 6,
      },
    },
    {
      key: 'lead-11',
      campaignKey: 'camp-5',
      company: {
        name: 'NordicLoom Retail',
        website: 'https://nordicloom.example.com',
        industry: 'E-Commerce',
        location: 'Hamburg',
        country: 'Germany',
        companySize: '155 employees',
        description: 'Sustainable home textiles e-commerce & wholesale.',
        businessModel: 'D2C and wholesale textile distribution',
        technologies: ['Magento', 'Odoo', 'Zendesk'],
        painPoints: ['Delayed visibility into wholesale partner restock cycles'],
        automationOpportunities: 'Wholesale account reorder prediction alerts.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Retail Profile (Seed)', url: 'https://example.com/nordicloom' }],
      },
      lead: {
        firstName: 'Freja',
        lastName: 'Lindqvist',
        email: 'f.lindqvist@nordicloom.example.com',
        jobTitle: 'Operations Manager',
        leadScore: 73,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'CONTACTED',
        source: 'Seed Dataset',
        qualificationExplanation: 'Good fit for wholesale replenishment workflow.',
        daysAgo: 5,
      },
    },
    {
      key: 'lead-12',
      campaignKey: 'camp-2',
      company: {
        name: 'Cascade Cold Storage',
        website: 'https://cascadecold.example.com',
        industry: 'Logistics',
        location: 'Portland, OR',
        country: 'United States',
        companySize: '340 employees',
        description: 'Temperature-controlled warehouse & regional drayage.',
        businessModel: 'Cold-chain warehousing',
        technologies: ['Manhattan WMS', 'Oracle', 'Outlook'],
        painPoints: ['Dock scheduling bottlenecks during harvest months'],
        automationOpportunities: 'Automated dock appointment rescheduling assistant.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Logistics Entry (Seed)', url: 'https://example.com/cascade' }],
      },
      lead: {
        firstName: 'Jordan',
        lastName: 'Reyes',
        email: 'j.reyes@cascadecold.example.com',
        jobTitle: 'VP of Logistics',
        leadScore: 78,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'SUPPRESSED',
        source: 'Seed Dataset',
        qualificationExplanation: 'Suppressed following explicit opt-out reply.',
        daysAgo: 4,
      },
    },
    {
      key: 'lead-13',
      campaignKey: 'camp-1',
      company: {
        name: 'Bramble Pay Technologies',
        website: 'https://bramblepay.example.com',
        industry: 'FinTech & SaaS',
        location: 'New York, NY',
        country: 'United States',
        companySize: '90 employees',
        description: 'Embedded B2B vendor payouts API.',
        businessModel: 'B2B payments infrastructure',
        technologies: ['Stripe', 'Xero', 'Linear', 'Retool'],
        painPoints: ['Manual investigation of failed ACH settlement batches'],
        automationOpportunities: 'Automated ACH return-code triage and summary drafting.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Fintech Index (Seed)', url: 'https://example.com/bramblepay' }],
      },
      lead: {
        firstName: 'Nadia',
        lastName: 'Al-Mansoor',
        email: 'n.almansoor@bramblepay.example.com',
        jobTitle: 'Head of Finance',
        leadScore: 82,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'QUALIFIED',
        source: 'Seed Dataset',
        qualificationExplanation: 'Lean finance ops team handling growing payout exceptions.',
        daysAgo: 1,
      },
    },
    {
      key: 'lead-14',
      campaignKey: 'camp-1',
      company: {
        name: 'Summit Peak Hardware',
        website: 'https://summitpeak.example.com',
        industry: 'Manufacturing',
        location: 'Denver, CO',
        country: 'United States',
        companySize: '35 employees',
        description: 'Local specialty hardware distributor.',
        businessModel: 'Regional hardware wholesale',
        technologies: ['QuickBooks Desktop', 'Excel'],
        painPoints: ['Legacy desktop accounting exports'],
        automationOpportunities: 'Low ROI at current billing volume.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Business Directory (Seed)', url: 'https://example.com/summitpeak' }],
      },
      lead: {
        firstName: 'Trevor',
        lastName: 'Walsh',
        email: 't.walsh@summitpeak.example.com',
        jobTitle: 'IT Administrator',
        leadScore: 44,
        qualificationStatus: 'UNQUALIFIED',
        leadStatus: 'UNQUALIFIED',
        source: 'Seed Dataset',
        qualificationExplanation: 'Below score threshold (44 < 75).',
        daysAgo: 5,
      },
    },
    {
      key: 'lead-15',
      campaignKey: 'camp-2',
      company: {
        name: 'Redwood Intermodal',
        website: 'https://redwoodintermodal.example.com',
        industry: 'Logistics',
        location: 'Oakland, CA',
        country: 'United States',
        companySize: '290 employees',
        description: 'West Coast rail-to-truck intermodal brokerage.',
        businessModel: 'Intermodal freight coordination',
        technologies: ['Trimble TMS', 'Salesforce', 'Gmail'],
        painPoints: ['Slow carrier insurance certificate verification'],
        automationOpportunities: 'Automated COI compliance monitoring & detention summaries.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'Logistics Profile (Seed)', url: 'https://example.com/redwood' }],
      },
      lead: {
        firstName: 'Maya',
        lastName: 'Lin',
        email: 'm.lin@redwoodintermodal.example.com',
        jobTitle: 'VP of Carrier Relations',
        leadScore: 85,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'CONTACTED',
        source: 'Seed Dataset',
        qualificationExplanation: 'High carrier onboarding and COI verification volume.',
        daysAgo: 1,
      },
    },
    {
      key: 'lead-16',
      campaignKey: 'camp-1',
      company: {
        name: 'Vanguard Telemetry Inc.',
        website: 'https://vanguardtelemetry.example.com',
        industry: 'FinTech & SaaS',
        location: 'Vancouver, BC',
        country: 'Canada',
        companySize: '125 employees',
        description: 'Industrial IoT fleet telemetry SaaS.',
        businessModel: 'Hardware + recurring fleet SaaS bundles',
        technologies: ['HubSpot', 'Chargebee', 'AWS'],
        painPoints: ['Bundle revenue allocation errors between hardware and SaaS SKUs'],
        automationOpportunities: 'Automated bundle quote validation helper.',
        researchStatus: 'COMPLETED',
        sources: [{ label: 'IoT Directory (Seed)', url: 'https://example.com/vanguard' }],
      },
      lead: {
        firstName: 'Arthur',
        lastName: 'Kowalski',
        email: 'a.kowalski@vanguardtelemetry.example.com',
        jobTitle: 'Director of Revenue Operations',
        leadScore: 77,
        qualificationStatus: 'QUALIFIED',
        leadStatus: 'CONTACTED',
        source: 'Seed Dataset',
        qualificationExplanation: 'Multi-currency USD/CAD subscription complexity.',
        daysAgo: 2,
      },
    },
  ];

  const leadMap = new Map();
  const now = Date.now();
  for (const item of companyAndLeadSeeds) {
    const company = await prisma.company.create({
      data: { ...item.company, userId: user.id },
    });
    const createdAt = new Date(now - item.lead.daysAgo * 24 * 60 * 60 * 1000);
    const { daysAgo: _daysAgo, ...leadFields } = item.lead;
    const lead = await prisma.lead.create({
      data: {
        ...leadFields,
        priorityLevel:
          leadFields.leadScore >= 80
            ? 'HIGH_PRIORITY'
            : leadFields.leadScore >= 60
              ? 'MEDIUM_PRIORITY'
              : 'LOW_PRIORITY',
        userId: user.id,
        companyId: company.id,
        campaignId: campaignMap.get(item.campaignKey)?.id || null,
        createdAt,
        lastActivityAt: createdAt,
      },
    });
    leadMap.set(item.key, lead);
  }

  const outreachSeeds = [
    {
      leadKey: 'lead-1',
      campaignKey: 'camp-1',
      subject: 'Cutting Stripe-to-NetSuite reconciliation hours at LedgerPulse',
      body: 'Hi Hannah,\n\nWould you be open to a 15-minute walkthrough showing how automated reconciliation triage flags Stripe vs. NetSuite mismatches before month-end close?\n\nBest,\nAlex Rivera',
      status: 'SENT',
      daysAgo: 2,
    },
    {
      leadKey: 'lead-2',
      campaignKey: 'camp-1',
      subject: 'Reducing metered billing dispute turnaround at ClearGrid',
      body: 'Hi Marcus,\n\nHappy to share a short demo of automated BigQuery usage dispute briefs for ClearGrid.\n\nBest,\nAlex Rivera',
      status: 'SENT',
      daysAgo: 4,
    },
    {
      leadKey: 'lead-3',
      campaignKey: 'camp-2',
      subject: 'Turning cold-chain quote emails into McLeod bids in 30s',
      body: 'Hi Devon,\n\nWe help regional LTL brokers auto-extract lane specs and draft carrier bids inside McLeod TMS.\n\nBest,\nAlex Rivera',
      status: 'SENT',
      daysAgo: 3,
    },
    {
      leadKey: 'lead-4',
      campaignKey: 'camp-2',
      subject: 'Automating BOL manifest checks across HarborLine port ops',
      body: 'Hi Elena,\n\nI put together a quick concept for automating CargoWise bill-of-lading verification.\n\nBest,\nAlex Rivera',
      status: 'PENDING_APPROVAL',
      daysAgo: 0,
    },
    {
      leadKey: 'lead-13',
      campaignKey: 'camp-1',
      subject: 'Automating ACH return-code triage for Bramble Pay finance',
      body: 'Hi Nadia,\n\nWe help fintech teams auto-classify settlement failures and draft merchant summaries.\n\nBest,\nAlex Rivera',
      status: 'PENDING_APPROVAL',
      daysAgo: 0,
    },
    {
      leadKey: 'lead-5',
      campaignKey: 'camp-1',
      subject: 'Eliminating Salesforce-to-Intacct order form checks',
      body: 'Hi Priya,\n\nWould love to show how an AI verification step catches order-form discrepancies prior to invoicing.\n\nBest,\nAlex Rivera',
      status: 'SENT',
      daysAgo: 3,
    },
    {
      leadKey: 'lead-8',
      campaignKey: 'camp-4',
      subject: 'Playbook-grounded NDA redline checks for Alder & Finch',
      body: 'Hi Oliver,\n\nSharing how legal ops teams automate initial clause risk matrices inside Word/iManage.\n\nBest,\nAlex Rivera',
      status: 'DRAFT',
      daysAgo: 0,
    },
    {
      leadKey: 'lead-6',
      campaignKey: 'camp-3',
      subject: 'Cutting 36-hour referral intake delays across Veridian clinics',
      body: 'Hi Dr. Okafor,\n\nWould love to walk through an automated clinic referral triage workflow.\n\nBest,\nAlex Rivera',
      status: 'SCHEDULED',
      daysAgo: 0,
    },
    {
      leadKey: 'lead-15',
      campaignKey: 'camp-2',
      subject: 'Automating drayage carrier COI & detention checks',
      body: 'Hi Maya,\n\nHappy to share a short workflow demo tailored to Trimble TMS teams.\n\nBest,\nAlex Rivera',
      status: 'SENT',
      daysAgo: 4,
    },
    {
      leadKey: 'lead-10',
      campaignKey: 'camp-5',
      subject: 'Preventing EU warehouse stockouts on top Kestrel SKUs',
      body: 'Hi Lukas,\n\nCan we share how automated supplier lead-time adjustments keep top sellers in stock?\n\nBest,\nAlex Rivera',
      status: 'SENT',
      daysAgo: 10,
    },
    {
      leadKey: 'lead-16',
      campaignKey: 'camp-1',
      subject: 'Hardware + SaaS bundle billing validation at Vanguard',
      body: 'Hi Arthur,\n\nWould a quick demo of automated Chargebee allocation checks help your RevOps team?\n\nBest,\nAlex Rivera',
      status: 'SENT',
      daysAgo: 3,
    },
    {
      leadKey: 'lead-7',
      campaignKey: 'camp-3',
      subject: 'Bilingual referral triage for MedRoute partner clinics',
      body: 'Hi Claire,\n\nWould you be open to seeing an automated bilingual intake classification preview?\n\nBest,\nAlex Rivera',
      status: 'FAILED',
      daysAgo: 2,
    },
  ];

  for (const item of outreachSeeds) {
    const lead = leadMap.get(item.leadKey);
    const camp = campaignMap.get(item.campaignKey);
    const ts = new Date(now - item.daysAgo * 24 * 60 * 60 * 1000);
    await prisma.outreachEmail.create({
      data: {
        userId: user.id,
        leadId: lead.id,
        campaignId: camp?.id || null,
        recipientEmail: lead.email,
        subject: item.subject,
        body: item.body,
        status: item.status,
        scheduledAt: item.status === 'SCHEDULED' ? new Date(now + 24 * 60 * 60 * 1000) : null,
        sentAt: item.status === 'SENT' ? ts : null,
        createdAt: ts,
      },
    });
  }

  const followUpSeeds = [
    { leadKey: 'lead-15', campaignKey: 'camp-2', seq: 1, offsetDays: 0, status: 'DUE_TODAY', subject: 'Quick bump: COI compliance automation', message: 'Hi Maya, bubbling this up in case carrier onboarding is a Q1 priority.' },
    { leadKey: 'lead-3', campaignKey: 'camp-2', seq: 1, offsetDays: 0, status: 'DUE_TODAY', subject: 'Pricing tiers & dispatcher workflow clip', message: 'Hi Devon, following up on your pricing question with a side-by-side ROI example.' },
    { leadKey: 'lead-5', campaignKey: 'camp-1', seq: 1, offsetDays: 1, status: 'UPCOMING', subject: 'Sage Intacct read-only scope notes', message: 'Hi Priya, checking whether the security brief answered your Sage Intacct questions.' },
    { leadKey: 'lead-1', campaignKey: 'camp-1', seq: 1, offsetDays: 1, status: 'SCHEDULED', subject: 'Walkthrough times for LedgerPulse', message: 'Hi Hannah, sharing two 15-minute slots next week.' },
    { leadKey: 'lead-4', campaignKey: 'camp-2', seq: 1, offsetDays: 3, status: 'UPCOMING', subject: 'Re: BOL manifest checks across ports', message: 'Hi Elena, wanted to share how drayage operators cut ETA tickets.' },
    { leadKey: 'lead-13', campaignKey: 'camp-1', seq: 1, offsetDays: 4, status: 'SCHEDULED', subject: 'ACH exception summary preview', message: 'Hi Nadia, sharing an example merchant settlement variance brief.' },
    { leadKey: 'lead-7', campaignKey: 'camp-3', seq: 2, offsetDays: 8, status: 'UPCOMING', subject: 'Welcome back — bilingual referral intake brief', message: 'Hi Claire, hope you had a great week away!' },
    { leadKey: 'lead-16', campaignKey: 'camp-1', seq: 2, offsetDays: 11, status: 'SCHEDULED', subject: 'Mid-month check-in on Chargebee checks', message: 'Hi Arthur, circling back mid-month as suggested.' },
    { leadKey: 'lead-10', campaignKey: 'camp-5', seq: 1, offsetDays: -14, status: 'COMPLETED', subject: 'Re: EU warehouse SKU stockout prevention', message: 'Hi Lukas, sharing the 3-warehouse reorder benchmark sheet.' },
    { leadKey: 'lead-12', campaignKey: 'camp-2', seq: 1, offsetDays: -1, status: 'CANCELLED', subject: 'Re: Dock scheduling bottlenecks', message: 'Cancelled automatically after contact opted out.' },
  ];

  for (const fu of followUpSeeds) {
    const lead = leadMap.get(fu.leadKey);
    const camp = campaignMap.get(fu.campaignKey);
    await prisma.followUp.create({
      data: {
        userId: user.id,
        leadId: lead.id,
        campaignId: camp?.id || null,
        sequenceNumber: fu.seq,
        scheduledAt: new Date(now + fu.offsetDays * 24 * 60 * 60 * 1000),
        status: fu.status,
        subject: fu.subject,
        message: fu.message,
      },
    });
  }

  const conversationSeeds = [
    {
      leadKey: 'lead-1',
      campaignKey: 'camp-1',
      subject: 'Re: Cutting Stripe-to-NetSuite reconciliation hours at LedgerPulse',
      classification: 'INTERESTED',
      status: 'OPEN',
      unread: true,
      suggestedReply: 'Thanks Hannah! Would Tuesday at 10:00 AM CT work for a 15-minute screen share?',
      outbound: 'Hi Hannah, would you be open to a 15-minute walkthrough on Stripe-to-NetSuite reconciliation?',
      inbound: 'Hi Alex — timely note. Our close dragged into day 9 last month. Yes, interested in a walkthrough next week.',
    },
    {
      leadKey: 'lead-2',
      campaignKey: 'camp-1',
      subject: 'Re: Reducing metered billing dispute turnaround at ClearGrid',
      classification: 'MEETING_REQUEST',
      status: 'OPEN',
      unread: true,
      suggestedReply: 'Thursday at 2:00 PM CT works well, Marcus — feel free to share your Billing Lead email.',
      outbound: 'Hi Marcus, happy to share a short demo of automated BigQuery usage dispute briefs.',
      inbound: 'Can we put 20 minutes on the calendar for Thursday afternoon? Please include our Billing Lead.',
    },
    {
      leadKey: 'lead-3',
      campaignKey: 'camp-2',
      subject: 'Re: Turning cold-chain quote emails into McLeod bids in 30s',
      classification: 'PRICING_INQUIRY',
      status: 'OPEN',
      unread: true,
      suggestedReply: 'Pricing scales by monthly quote volume rather than per dispatcher seat, Devon.',
      outbound: 'Hi Devon, we help regional LTL brokers auto-extract lane specs into McLeod TMS.',
      inbound: 'Interesting concept — how do you price this? Per dispatcher seat or per quote?',
    },
    {
      leadKey: 'lead-5',
      campaignKey: 'camp-1',
      subject: 'Re: Eliminating Salesforce-to-Intacct order form checks',
      classification: 'INFORMATION_REQUEST',
      status: 'OPEN',
      unread: false,
      suggestedReply: 'Our architecture isolates credentials server-side and uses read-only Sage Intacct scopes first.',
      outbound: 'Hi Priya, would love to show how an AI verification step catches order-form discrepancies.',
      inbound: 'Could you send over a 1-page security summary and Sage Intacct connector overview?',
    },
    {
      leadKey: 'lead-11',
      campaignKey: 'camp-5',
      subject: 'Re: Wholesale reorder prediction for NordicLoom',
      classification: 'NOT_INTERESTED',
      status: 'OPEN',
      unread: false,
      suggestedReply: 'Understood completely, Freja — wishing your team a smooth Q1 rollout.',
      outbound: 'Hi Freja, sharing a quick look at automated wholesale reorder forecasting.',
      inbound: 'Thanks for reaching out, though we already locked our Q1 ERP roadmap.',
    },
    {
      leadKey: 'lead-12',
      campaignKey: 'camp-2',
      subject: 'Re: Automated dock scheduling for Cascade',
      classification: 'UNSUBSCRIBE',
      status: 'ARCHIVED',
      unread: false,
      suggestedReply: 'You have been removed immediately and marked Suppressed.',
      outbound: 'Hi Jordan, wanted to share how cold-storage operators streamline dock requests.',
      inbound: 'Please remove me from your outreach list. Thanks.',
    },
    {
      leadKey: 'lead-7',
      campaignKey: 'camp-3',
      subject: 'Automatic reply: Bilingual referral triage for MedRoute',
      classification: 'OUT_OF_OFFICE',
      status: 'OPEN',
      unread: false,
      suggestedReply: 'No action needed today — follow-up scheduled after December 8.',
      outbound: 'Hi Claire, would you be open to seeing a bilingual referral classification preview?',
      inbound: 'Auto-Reply: I am out of the office returning December 8 with limited email access.',
    },
    {
      leadKey: 'lead-16',
      campaignKey: 'camp-1',
      subject: 'Re: Hardware + SaaS bundle billing validation at Vanguard',
      classification: 'UNCLEAR',
      status: 'OPEN',
      unread: true,
      suggestedReply: 'Thanks Arthur! Happy to circle back mid-month or loop in your finance lead.',
      outbound: 'Hi Arthur, would a quick demo of automated Chargebee allocation checks help?',
      inbound: 'Forwarding internally — check with our finance lead or circle back mid-month.',
    },
  ];

  for (const conv of conversationSeeds) {
    const lead = leadMap.get(conv.leadKey);
    const camp = campaignMap.get(conv.campaignKey);
    const createdConv = await prisma.conversation.create({
      data: {
        userId: user.id,
        leadId: lead.id,
        campaignId: camp?.id || null,
        subject: conv.subject,
        classification: conv.classification,
        status: conv.status,
        unread: conv.unread,
        suggestedReply: conv.suggestedReply,
      },
    });

    await prisma.conversationMessage.createMany({
      data: [
        {
          conversationId: createdConv.id,
          senderType: 'AGENT',
          senderName: 'Atlas B2B Scout',
          subject: conv.subject,
          body: conv.outbound,
          sentAt: new Date(now - 2 * 24 * 60 * 60 * 1000),
        },
        {
          conversationId: createdConv.id,
          senderType: 'LEAD',
          senderName: `${lead.firstName} ${lead.lastName}`,
          subject: conv.subject,
          body: conv.inbound,
          sentAt: new Date(now - 6 * 60 * 60 * 1000),
        },
      ],
    });
  }

  const activitySeeds = [
    { action: 'Reply received', description: 'Hannah Vance replied expressing walkthrough interest.', status: 'SUCCESS', agentName: 'Reply Classifier' },
    { action: 'Reply received', description: 'Marcus Chen requested a Thursday meeting.', status: 'SUCCESS', agentName: 'Reply Classifier' },
    { action: 'Reply received', description: 'Devon Brooks asked about quote-volume pricing.', status: 'INFO', agentName: 'Reply Classifier' },
    { action: 'Email generated', description: 'Drafted outreach for Elena Rostova (HarborLine Cargo).', status: 'INFO', agentName: 'Outreach Writer' },
    { action: 'Lead discovered', description: 'Added Sophia Patel — Thames Counsel Partners.', status: 'INFO', agentName: 'Discovery Scout' },
    { action: 'Email generated', description: 'Saved initial UK NDA draft for Oliver Bennett.', status: 'INFO', agentName: 'Outreach Writer' },
    { action: 'Research completed', description: 'Analyzed Alder & Finch Corporate Law.', status: 'SUCCESS', agentName: 'Research Analyst' },
    { action: 'Email generated', description: 'Prepared ACH triage draft for Nadia Al-Mansoor.', status: 'INFO', agentName: 'Outreach Writer' },
    { action: 'Lead qualified', description: 'Qualified Bramble Pay Technologies (82/100).', status: 'SUCCESS', agentName: 'Qualification Engine' },
    { action: 'Reply received', description: 'Priya Nair requested SOC 2 and Sage Intacct info.', status: 'INFO', agentName: 'Reply Classifier' },
    { action: 'Follow-up scheduled', description: 'Scheduled Follow-up #1 for Maya Lin.', status: 'INFO', agentName: 'Sequence Planner' },
    { action: 'Reply received', description: 'Arthur Kowalski reply flagged Unclear.', status: 'WARNING', agentName: 'Reply Classifier' },
    { action: 'Agent paused', description: 'Healthcare Intake Triage sequence paused.', status: 'WARNING', agentName: 'Bounded Orchestrator' },
    { action: 'Error', description: 'Simulated delivery retry error on MedRoute outreach.', status: 'ERROR', agentName: 'Outreach Dispatcher' },
    { action: 'Email sent', description: 'Recorded initial outreach to Hannah Vance.', status: 'SUCCESS', agentName: 'Outreach Dispatcher' },
    { action: 'Email approved', description: 'Operator approved LedgerPulse outreach.', status: 'SUCCESS', agentName: 'Approval Gate' },
    { action: 'Reply received', description: 'Unsubscribe detected for Jordan Reyes — suppressed.', status: 'WARNING', agentName: 'Reply Classifier' },
    { action: 'Lead qualified', description: 'Qualified LedgerPulse Systems (92/100).', status: 'SUCCESS', agentName: 'Qualification Engine' },
    { action: 'Email sent', description: 'Recorded outreach to Devon Brooks.', status: 'SUCCESS', agentName: 'Outreach Dispatcher' },
    { action: 'Email sent', description: 'Recorded outreach to Marcus Chen.', status: 'SUCCESS', agentName: 'Outreach Dispatcher' },
    { action: 'Agent resumed', description: 'Resumed daily outbound window.', status: 'INFO', agentName: 'Bounded Orchestrator' },
    { action: 'Agent stopped', description: 'Completed Retail Inventory Forecasting cohort.', status: 'SUCCESS', agentName: 'Bounded Orchestrator' },
  ];

  await prisma.activityLog.createMany({
    data: activitySeeds.map((act, idx) => ({
      userId: user.id,
      action: act.action,
      description: act.description,
      status: act.status,
      agentName: act.agentName,
      createdAt: new Date(now - idx * 60 * 60 * 1000),
    })),
  });

  console.log(`Seeded development workspace cleanly for ${DEV_USER_EMAIL}.`);
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

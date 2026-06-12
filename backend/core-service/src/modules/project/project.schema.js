const { z } = require('zod');
const { PROJECT_VISIBILITY, ROLE } = require('../../shared/interfaces/enums');

const createProjectSchema = z.object({
  name:        z.string().min(2).max(100),
  description: z.string().max(1000).optional().default(''),
  visibility:  z.enum(Object.values(PROJECT_VISIBILITY)).optional().default('private'),
  dueDate:     z.string().datetime({ offset: true }).optional().nullable(),
  status:      z.string().max(50).optional(),
  workspaceId: z.string().optional(),
  ownerName: z.string().optional(),
  ownerFullName: z.string().optional(),
  ownerEmail: z.string().email().optional(),
});

const updateProjectSchema = z.object({
  name:        z.string().min(2).max(100).optional(),
  description: z.string().max(1000).optional(),
  visibility:  z.enum(Object.values(PROJECT_VISIBILITY)).optional(),
  dueDate:     z.string().datetime({ offset: true }).optional().nullable(),
  status:      z.string().max(50).optional(),
  isArchived:  z.boolean().optional(),
});

const milestoneSchema = z.object({
  title:       z.string().min(1).max(200),
  dueDate:     z.string().datetime({ offset: true }).optional().nullable(),
  isCompleted: z.boolean().optional(),
});

const memberSchema = z.object({
  userId: z.string().min(1, 'userId is required'),
  role:   z.enum([ROLE.MANAGER, ROLE.MEMBER]).optional().default(ROLE.MEMBER),
  fullName: z.string().optional(),
  name: z.string().optional(),
  email: z.string().email().optional(),
});

const memberRoleSchema = z.object({
  role: z.enum([ROLE.MANAGER, ROLE.MEMBER]),
});

const inviteEmailSchema = z.object({
  email: z.string().email('Invalid email').toLowerCase(),
});

const inviteExistingMemberSchema = z.object({
  userId: z.string().optional(),
  memberId: z.string().optional(),
  fullName: z.string().optional(),
  name: z.string().optional(),
  email: z.string().email().optional(),
  role: z.enum([ROLE.MANAGER, ROLE.MEMBER]).optional().default(ROLE.MEMBER),
}).refine((data) => data.userId || data.memberId || data.fullName || data.name || data.email, {
  message: 'userId/memberId, fullName/name or email is required',
});

const acceptInviteSchema = z.object({
  token: z.string().min(1, 'Invite token is required'),
});

const declineInviteSchema = acceptInviteSchema;

module.exports = {
  createProjectSchema, updateProjectSchema,
  milestoneSchema, memberSchema, memberRoleSchema,
  inviteEmailSchema, inviteExistingMemberSchema, acceptInviteSchema, declineInviteSchema,
};

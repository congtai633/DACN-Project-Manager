const { Router } = require('express');
const ctrl       = require('./project.controller');
const validate   = require('../../shared/middlewares/validate.middleware');
const {
  createProjectSchema, updateProjectSchema,
  milestoneSchema, memberSchema, memberRoleSchema,
  inviteEmailSchema, inviteExistingMemberSchema, acceptInviteSchema, declineInviteSchema,
} = require('./project.schema');

const router = Router();

router.get('/',    ctrl.getProjects);
router.post('/',   validate(createProjectSchema), ctrl.createProject);
router.get('/invitations/my', ctrl.getMyInvitations);
router.get('/:id', ctrl.getProjectById);
router.put('/:id', validate(updateProjectSchema), ctrl.updateProject);
router.delete('/:id', ctrl.deleteProject);
router.patch('/:id/archive', ctrl.archiveProject);

// Members
router.get('/:id/members',              ctrl.getMembers);
router.post('/:id/members',             validate(memberSchema),     ctrl.addMember);
router.patch('/:id/members/:memberId/role', validate(memberRoleSchema), ctrl.updateMemberRole);
router.delete('/:id/members/:memberId', ctrl.removeMember);

// Invitations
router.get('/:id/invitations/stats', ctrl.getInviteStats);
router.post('/:id/invitations/email', validate(inviteEmailSchema), ctrl.inviteByEmail);
router.post('/:id/invitations/existing', validate(inviteExistingMemberSchema), ctrl.inviteExistingMember);
router.post('/invitations/accept', validate(acceptInviteSchema), ctrl.acceptInvite);
router.post('/invitations/decline', validate(declineInviteSchema), ctrl.declineInvite);

// Milestones
router.post('/:id/milestones',          validate(milestoneSchema),  ctrl.addMilestone);
router.put('/:id/milestones/:mid',      validate(milestoneSchema),  ctrl.updateMilestone);
router.delete('/:id/milestones/:mid',   ctrl.deleteMilestone);

module.exports = router;

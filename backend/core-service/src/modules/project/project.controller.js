const svc      = require('./project.service');
const response = require('../../shared/utils/response');

const createProject    = async (req, res, next) => { try { return response.created(res, await svc.createProject(req.user, req.body)); } catch (e) { next(e); } };
const getProjects      = async (req, res, next) => { try { return response.ok(res, await svc.getProjects(req.user, req.query)); } catch (e) { next(e); } };
const getProjectById   = async (req, res, next) => { try { return response.ok(res, await svc.getProjectById(req.user, req.params.id)); } catch (e) { next(e); } };
const updateProject    = async (req, res, next) => { try { return response.ok(res, await svc.updateProject(req.user, req.params.id, req.body), 'Project updated'); } catch (e) { next(e); } };
const deleteProject    = async (req, res, next) => { try { await svc.deleteProject(req.user, req.params.id); return response.ok(res, null, 'Project deleted'); } catch (e) { next(e); } };
const archiveProject   = async (req, res, next) => { try { return response.ok(res, await svc.archiveProject(req.user, req.params.id), 'Project archived'); } catch (e) { next(e); } };

const getMembers       = async (req, res, next) => { try { return response.ok(res, await svc.getMembers(req.user, req.params.id)); } catch (e) { next(e); } };
const addMember        = async (req, res, next) => { try { return response.ok(res, await svc.addMember(req.user, req.params.id, req.body.userId, req.body.role, req.body), 'Member added'); } catch (e) { next(e); } };
const updateMemberRole = async (req, res, next) => { try { return response.ok(res, await svc.updateMemberRole(req.user, req.params.id, req.params.memberId, req.body.role), 'Role updated'); } catch (e) { next(e); } };
const removeMember     = async (req, res, next) => { try { await svc.removeMember(req.user, req.params.id, req.params.memberId); return response.ok(res, null, 'Member removed'); } catch (e) { next(e); } };

const inviteByEmail   = async (req, res, next) => { try { return response.created(res, await svc.inviteByEmail(req.user, req.params.id, req.body.email), 'Member invited by email'); } catch (e) { next(e); } };
const inviteExistingMember = async (req, res, next) => { try { return response.ok(res, await svc.inviteExistingMember(req.user, req.params.id, req.body), 'Existing member invited'); } catch (e) { next(e); } };
const getMyInvitations = async (req, res, next) => { try { return response.ok(res, await svc.getMyInvitations(req.user)); } catch (e) { next(e); } };
const acceptInvite    = async (req, res, next) => { try { return response.ok(res, await svc.acceptInvite(req.user, req.body.token), 'Invite accepted'); } catch (e) { next(e); } };
const declineInvite   = async (req, res, next) => { try { return response.ok(res, await svc.declineInvite(req.user, req.body.token), 'Invite declined'); } catch (e) { next(e); } };
const getInviteStats  = async (req, res, next) => { try { return response.ok(res, await svc.getInviteStats(req.user, req.params.id)); } catch (e) { next(e); } };

const addMilestone     = async (req, res, next) => { try { return response.ok(res, await svc.addMilestone(req.user, req.params.id, req.body), 'Milestone added'); } catch (e) { next(e); } };
const updateMilestone  = async (req, res, next) => { try { return response.ok(res, await svc.updateMilestone(req.user, req.params.id, req.params.mid, req.body), 'Milestone updated'); } catch (e) { next(e); } };
const deleteMilestone  = async (req, res, next) => { try { return response.ok(res, await svc.deleteMilestone(req.user, req.params.id, req.params.mid), 'Milestone deleted'); } catch (e) { next(e); } };

module.exports = {
  createProject, getProjects, getProjectById, updateProject, deleteProject, archiveProject,
  getMembers, addMember, updateMemberRole, removeMember,
  inviteByEmail, inviteExistingMember, acceptInvite, declineInvite, getInviteStats, getMyInvitations,
  addMilestone, updateMilestone, deleteMilestone,
};

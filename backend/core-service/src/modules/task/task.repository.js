const Task = require('./task.model');

const findById = (id) => Task.findById(id);

const findByProject = (projectId, filters = {}, options = {}) => {
  const match = { projectId, isArchived: false, ...filters };
  let query = Task.find(match);
  if (options.skip != null) query = query.skip(options.skip);
  if (options.limit != null) query = query.limit(options.limit);
  return query;
};

// BUG FIX: support finding by workspaceId if projectId is not provided

const findByProjects = (projectIds = [], filters = {}, options = {}) => {
  if (!Array.isArray(projectIds) || projectIds.length === 0) return Promise.resolve([]);
  const match = { projectId: { $in: projectIds }, isArchived: false, ...filters };
  let query = Task.find(match);
  if (options.skip != null) query = query.skip(options.skip);
  if (options.limit != null) query = query.limit(options.limit);
  return query;
};

const findByProjectOrWorkspace = (workspaceId, projectId, filters = {}, options = {}) => {
  const match = { workspaceId, isArchived: false, ...filters };
  if (projectId) match.projectId = projectId;
  
  let query = Task.find(match);
  if (options.skip  != null) query = query.skip(options.skip);
  if (options.limit != null) query = query.limit(options.limit);
  return query;
};

const findByAssignee = (assigneeId, filters = {}) =>
  Task.find({ assigneeId, isArchived: false, ...filters });

const findSubTasks = (parentTaskId) =>
  Task.find({ parentTaskId, isArchived: false });

const findOverdue = (workspaceId) =>
  Task.find({
    workspaceId,
    dueDate:    { $lt: new Date() },
    status:     { $nin: ['done', 'cancelled'] },
    isArchived: false,
  });

const create     = (data) => Task.create(data);

const updateById = (id, data) =>
  Task.findByIdAndUpdate(id, data, { new: true, runValidators: true });

const deleteById = (id) => Task.findByIdAndDelete(id);

const deleteSubTasks = (parentTaskId) =>
  Task.deleteMany({ parentTaskId });

const pushTimeEntry = (id, entry) =>
  Task.findByIdAndUpdate(id, { $push: { timeEntries: entry } }, { new: true });

const countByProject = (projectId) =>
  Task.countDocuments({ projectId, isArchived: false });

const groupByStatus = (projectId) =>
  Task.aggregate([
    { $match: { projectId: new (require('mongoose').Types.ObjectId)(projectId), isArchived: false } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

module.exports = {
  findById, findByProject, findByProjects, findByProjectOrWorkspace, findByAssignee,
  findSubTasks, findOverdue,
  create, updateById, deleteById, deleteSubTasks,
  pushTimeEntry, countByProject, groupByStatus,
};

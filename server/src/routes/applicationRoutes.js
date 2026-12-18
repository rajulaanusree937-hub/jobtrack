const express = require('express');
const controller = require('../controllers/applicationController');
const validate = require('../middleware/validate');
const validateObjectId = require('../middleware/validateObjectId');
const requireAuth = require('../middleware/auth');
const {
  createSchema,
  updateSchema,
  listQuerySchema,
  upcomingQuerySchema,
} = require('../validators/applicationValidator');

const router = express.Router();

router.use(requireAuth); // every application route needs a logged-in user

router.get('/', validate(listQuerySchema, 'query'), controller.list);
router.get('/stats', controller.stats); // must be registered before '/:id'
router.get('/upcoming', validate(upcomingQuerySchema, 'query'), controller.upcoming);
router.post('/', validate(createSchema), controller.create);

router.get('/:id', validateObjectId, controller.getOne);
router.patch('/:id', validateObjectId, validate(updateSchema), controller.update);
router.delete('/:id', validateObjectId, controller.remove);

module.exports = router;

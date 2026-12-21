export const DEFAULT_DEV_PROJECT = 'supertool';
export const PROTECTED_VOLUME_NAME_LIST = ['supertool_postgres-data'];
export const PLAYWRIGHT_IMAGE_REPOSITORY = 'mcr.microsoft.com/playwright';
export const TESTCONTAINERS_MIN_AGE_MS = 3_600_000;

const LABEL = {
  COMPOSE_PROJECT: 'com.docker.compose.project',
  COMPOSE_WORKING_DIR: 'com.docker.compose.project.working_dir',
  TESTCONTAINERS: 'org.testcontainers',
};
const REPO_PROJECT_PREFIX = 'supertool-';
const REPO_IMAGE_PREFIX = 'supertool-';
const DEFAULT_TAG = 'latest';
const REPOSITORY_START_INDEX = 0;
const TAG_SEPARATOR_LENGTH = 1;

const getProject = (resource) => resource.labels?.[LABEL.COMPOSE_PROJECT];

const checkIsInsideRoot = (directory, rootList) =>
  rootList.some((root) => directory === root || directory.startsWith(`${root}/`));

const splitImageRef = (ref) => {
  const lastColon = ref.lastIndexOf(':');
  const hasTag = lastColon > ref.lastIndexOf('/');

  return {
    repository: hasTag ? ref.slice(REPOSITORY_START_INDEX, lastColon) : ref,
    tag: hasTag ? ref.slice(lastColon + TAG_SEPARATOR_LENGTH) : DEFAULT_TAG,
  };
};

const normalizeImageRef = (ref) => {
  const { repository, tag } = splitImageRef(ref);

  return `${repository}:${tag}`;
};

const checkRunsInsideRepo = (container, repoRootList) => {
  const workingDir = container.labels?.[LABEL.COMPOSE_WORKING_DIR];

  return (
    getProject(container) !== undefined &&
    workingDir !== undefined &&
    checkIsInsideRoot(workingDir, repoRootList)
  );
};

const getRepoProjectSet = ({ containerList, volumeList, networkList, imageList, repoRootList }) => {
  const insideRepoProjectList = containerList
    .filter((container) => checkRunsInsideRepo(container, repoRootList))
    .map((container) => getProject(container));
  const prefixedProjectList = [...containerList, ...volumeList, ...networkList, ...imageList]
    .map((resource) => getProject(resource))
    .filter((project) => project?.startsWith(REPO_PROJECT_PREFIX));
  const projectSet = new Set([...insideRepoProjectList, ...prefixedProjectList]);

  projectSet.delete(DEFAULT_DEV_PROJECT);

  return projectSet;
};

const getRemovableProjectSet = ({ inventory, onlyProject }) => {
  const runningProjectSet = new Set(
    inventory.containerList.filter((container) => container.running).map(getProject),
  );
  const candidateSet =
    onlyProject === undefined ? getRepoProjectSet(inventory) : new Set([onlyProject]);
  candidateSet.delete(DEFAULT_DEV_PROJECT);

  return {
    removableProjectSet: new Set(
      [...candidateSet].filter((project) => !runningProjectSet.has(project)),
    ),
    busyProjectList: [...candidateSet]
      .filter((project) => runningProjectSet.has(project))
      .toSorted(),
  };
};

const selectContainerList = ({ containerList, removableProjectSet, onlyProject, now }) =>
  containerList.flatMap((container) => {
    if (container.running) {
      return [];
    }

    const project = getProject(container);

    if (project !== undefined && removableProjectSet.has(project)) {
      return [{ ...container, reason: `stopped container of compose project ${project}` }];
    }

    const oldEnough = now - container.createdAt >= TESTCONTAINERS_MIN_AGE_MS;

    if (
      onlyProject === undefined &&
      container.labels?.[LABEL.TESTCONTAINERS] === 'true' &&
      oldEnough
    ) {
      return [{ ...container, reason: 'stopped Testcontainers container older than one hour' }];
    }

    return [];
  });

const selectByProject = ({ resourceList, removableProjectSet, kind, keptNameSet = new Set() }) =>
  resourceList.flatMap((resource) => {
    const project = getProject(resource);

    if (project === undefined || !removableProjectSet.has(project)) {
      return [];
    }

    if (PROTECTED_VOLUME_NAME_LIST.includes(resource.name) || keptNameSet.has(resource.name)) {
      return [];
    }

    return [{ ...resource, reason: `${kind} of compose project ${project}` }];
  });

const getUnownedImageRefReason = ({ ref, pinnedPlaywrightVersion }) => {
  const { repository, tag } = splitImageRef(ref);

  if (
    repository === PLAYWRIGHT_IMAGE_REPOSITORY &&
    pinnedPlaywrightVersion !== undefined &&
    !tag.startsWith(`v${pinnedPlaywrightVersion}-`)
  ) {
    return `Playwright image of another version than the pinned ${pinnedPlaywrightVersion}`;
  }

  if (repository.startsWith(REPO_IMAGE_PREFIX)) {
    return 'image built by this repo, not used by any remaining container';
  }

  return undefined;
};

const getImageRefReason = ({
  ref,
  image,
  removableProjectSet,
  onlyProject,
  pinnedPlaywrightVersion,
}) => {
  const project = getProject(image);

  if (project !== undefined && removableProjectSet.has(project)) {
    return `image built by compose project ${project}`;
  }

  if (onlyProject !== undefined) {
    return undefined;
  }

  return getUnownedImageRefReason({ ref, pinnedPlaywrightVersion });
};

const selectImageRefList = ({
  imageList,
  remainingContainerList,
  removableProjectSet,
  onlyProject,
  pinnedPlaywrightVersion,
}) => {
  const usedImageIdSet = new Set(remainingContainerList.map((container) => container.imageId));
  const usedImageRefSet = new Set(
    remainingContainerList.map((container) => normalizeImageRef(container.image)),
  );

  return imageList.flatMap((image) => {
    const used =
      usedImageIdSet.has(image.id) ||
      image.refList.some((ref) => usedImageRefSet.has(normalizeImageRef(ref)));

    if (used) {
      return [];
    }

    return image.refList.flatMap((ref) => {
      const reason = getImageRefReason({
        ref,
        image,
        removableProjectSet,
        onlyProject,
        pinnedPlaywrightVersion,
      });

      return reason === undefined ? [] : [{ id: image.id, ref, reason }];
    });
  });
};

export const selectResources = ({
  containerList,
  imageList,
  volumeList,
  networkList,
  repoRootList,
  pinnedPlaywrightVersion,
  now,
  onlyProject,
}) => {
  const inventory = { containerList, imageList, volumeList, networkList, repoRootList };
  const { removableProjectSet, busyProjectList } = getRemovableProjectSet({
    inventory,
    onlyProject,
  });
  const selectedContainerList = selectContainerList({
    containerList,
    removableProjectSet,
    onlyProject,
    now,
  });
  const selectedContainerIdSet = new Set(selectedContainerList.map((container) => container.id));
  const remainingContainerList = containerList.filter(
    (container) => !selectedContainerIdSet.has(container.id),
  );

  return {
    containerList: selectedContainerList,
    networkList: selectByProject({
      resourceList: networkList,
      removableProjectSet,
      kind: 'network',
    }),
    volumeList: selectByProject({
      resourceList: volumeList,
      removableProjectSet,
      kind: 'volume',
      keptNameSet: new Set(
        remainingContainerList.flatMap((container) => container.volumeNameList ?? []),
      ),
    }),
    imageRefList: selectImageRefList({
      imageList,
      remainingContainerList,
      removableProjectSet,
      onlyProject,
      pinnedPlaywrightVersion,
    }),
    busyProjectList,
  };
};

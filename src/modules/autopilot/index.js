import { Bot } from 'lucide-react'

export const AutopilotModule = {
  id: 'autopilot',
  nav: [
    {
      to: '/autopilot/agents', text: 'AI Agents', icon: Bot, section: 'operations',
      tabs: [
        { to: '/autopilot/agents', text: 'Agents', permission: 'ai.agents.read' },
        { to: '/autopilot/tasks',  text: 'Tasks',  permission: 'ai.agents.runs.read' },
        { to: '/autopilot/skills', text: 'Skills', permission: 'ai.agents.read' },
      ],
    },
  ],
  routes: [
    { path: '/autopilot/agents/:id?', load: () => import('../../pages/autopilot/AiAgentsPage') },
    { path: '/autopilot/tasks/:id?',  load: () => import('../../pages/autopilot/TasksPage') },
    { path: '/autopilot/skills/:id?', load: () => import('../../pages/autopilot/SkillsPage') },
  ],
}

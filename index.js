// dsh-model-guard — 宿主半边 / host half.
//
// 这个 bundle 的全部工作都在浏览器半边（client.js 读 modelSelection 投影并渲染警示）。
// 宿主侧只需要一个能被 cordis 装载的空插件：本文件顶层只放纯数据，
// 不 import 任何 node: 内置模块（DSH 的客户端打包器也会读到本文件）。
export const name = 'model-guard'
export const inject = []

export function apply() {}

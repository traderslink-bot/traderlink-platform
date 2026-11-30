// @vitest-environment jsdom

import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { expect, it, vi } from "vitest";

import { createTraderMaterialTheme } from "@/app/mui-theme";
import { ScannerLayoutToolbar } from "@/app/(dashboard)/screeners/workspace/scanner-layout-editor";
import { widgets } from "@/app/(dashboard)/screeners/workspace/scanner-desktop-layout";

it("saves an unnamed Default edit under the next available name", async () => {
  const previous = Reflect.get(globalThis, "IS_REACT_ACT_ENVIRONMENT");
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  const container=document.createElement("div");
  document.body.append(container);
  const root=createRoot(container);
  const saved=vi.fn();

  function Editor() {
    const [editing,setEditing]=useState(false);
    const [name,setName]=useState("");
    const [visible,setVisible]=useState(widgets);
    return createElement(ScannerLayoutToolbar,{
      addCard:{available:false,onOpen:()=>{},onAdd:()=>{}},
      editing,name,active:"",setName,saved:[{ name: "Layout 1", rectangles: {} }],visible,message:"",canUndo:false,
      onEdit:()=>setEditing(true),
      onToggle:widget=>setVisible(current=>current.filter(item=>item!==widget)),
      onSave:saveName=>{saved(saveName,visible);setEditing(false);},
      onCancel:()=>setEditing(false),onSelect:()=>{},onReset:()=>{},onPreset:()=>{},onUndo:()=>{},
    });
  }
  const action=(label:string,scope:ParentNode=document)=>[...scope.querySelectorAll<HTMLButtonElement>("button")].find(
    button=>(button.getAttribute("aria-label")??button.textContent)===label,
  )!;
  const click=(element:HTMLElement)=>act(async()=>{element.click();});
  const settings=()=>document.querySelector('[role="region"][aria-label="Layout settings"]');
  const prompt=()=>document.querySelector('[role="dialog"]');
  try {
    await act(async()=>{
      root.render(createElement(ThemeProvider,{theme:createTraderMaterialTheme("dark")},createElement(Editor)));
    });
    await click(action("Edit layout"));
    const breakoutLabel=[...settings()!.querySelectorAll("label")].find(label=>label.textContent==="Breakouts");
    const checkbox=breakoutLabel?.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(checkbox?.checked).toBe(true);
    await click(checkbox!);
    await click(action("Close layout settings"));
    expect(settings()).toBeNull();

    expect(action("Save").disabled).toBe(false);
    await click(action("Save"));
    expect(settings()).toBeNull();
    expect(prompt()).toBeNull();
    expect(saved).toHaveBeenCalledOnce();
    expect(saved).toHaveBeenCalledWith("Layout 2",widgets.filter(widget=>widget!=="breakouts"));
  } finally {
    await act(async()=>{root.unmount();});
    container.remove();
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", previous);
  }
});

it("requires confirmation before overwriting the layout being edited", async () => {
  const previous = Reflect.get(globalThis, "IS_REACT_ACT_ENVIRONMENT");
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const onSave = vi.fn();
  const noop = () => {};
  const click = (scope: ParentNode, name: string) => act(async () => {
    [...scope.querySelectorAll<HTMLButtonElement>("button")].find(button => button.textContent === name)!.click();
  });
  const dialog = () => document.querySelector('[role="dialog"][aria-labelledby="replace-desktop-layout-title"]');

  try {
    await act(async () => root.render(createElement(ThemeProvider, { theme: createTraderMaterialTheme("dark") },
      createElement(ScannerLayoutToolbar, {
        addCard: { available: false, onOpen: noop, onAdd: noop },
        editing: true, name: "Morning", active: "Morning", saved: [{ name: "Morning", rectangles: {} }],
        setName: noop, visible: widgets, onToggle: noop, message: "", canUndo: false,
        onEdit: noop, onSelect: noop, onSave, onCancel: noop, onReset: noop, onPreset: noop, onUndo: noop,
      }),
    )));
    await click(container, "Save");
    expect(dialog()?.textContent).toContain("Replace “Morning”");
    expect(onSave).not.toHaveBeenCalled();
    await click(dialog()!, "Cancel");
    expect(onSave).not.toHaveBeenCalled();
    await click(container, "Save");
    await click(dialog()!, "Replace");
    expect(onSave).toHaveBeenCalledExactlyOnceWith("Morning");
  } finally {
    await act(async () => root.unmount());
    container.remove();
    Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", previous);
  }
});

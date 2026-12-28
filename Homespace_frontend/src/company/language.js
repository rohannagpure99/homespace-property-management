import {createContext,useContext} from "react";
import translations from "./languages.json";

export const LanguageContext=createContext("en");

export function useText(){
  return translator(useContext(LanguageContext));
}

export function translator(language){
  return key=>language==="en"?key:translations[key]?.[language==="hi"?0:1]??key;
}

export function preference(account){
  try {
    const value=localStorage.getItem("homespace.language."+account);
    if(value==="hi"||value==="mr")return value;
  } catch { /* Browser storage may be disabled. */ }
  return "en";
}

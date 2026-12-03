#!/usr/bin/env dotnet
#:package Reverb.Runtime@0.1.0
// reverb-notebook v1

// %% setup
using Reverb;
using static Reverb.Notebook;

// %% [markdown] id=intro
// # Tabs

// %% id=shared
var greeting = "hello";
Console.WriteLine("shared output");

// %% [markdown] id=first-intro tab=First
// ## First tab

// %% id=first-code
Console.WriteLine($"first {greeting}");

// %% [markdown] id=second-intro tab="Second tab"
// ## Second tab

// %% id=second-code
Console.WriteLine($"second {greeting}");
